import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Config } from "./config.js";
import { planFiles, planSteps, parseReview, validatePlan, validateSpec } from "./core/markdown.js";
import { tickStep, upsertSteps } from "./core/scratchpad.js";
import { loadState, makeTaskId, newState, saveState, taskDir, validateTaskId } from "./core/state.js";
import { AladdinError } from "./errors.js";
import { loadCases } from "./eval/cases.js";
import { inspectDiff } from "./git/diffGuard.js";
import { captureBaseline } from "./git/inspect.js";
import { assertMayImplement, raiseRisk } from "./policy/enforce.js";
import { outcome, renderReport, writeDiagnostic, writeReport } from "./report/reporter.js";
import { addInvestigationNote, beginReplan, clearCheckRetries, recordVerificationFailure } from "./recovery/retry.js";
import { discoverSkills } from "./skills/discover.js";
import type { CheckResult, TaskState } from "./types.js";
import { requiredStatus } from "./types.js";
import { runPreflight } from "./verify/preflight.js";
import { discoverCommands } from "./verify/discover.js";
import { runProfile } from "./verify/runner.js";

const TEMPLATE_FILES = ["Spec.md", "Plan.md", "Scratchpad.md", "Review.md"] as const;

export async function initTask(
  config: Config,
  options: { objective: string; small: boolean; taskId?: string },
): Promise<TaskState> {
  const objective = options.objective.trim();
  if (!objective) {
    throw new AladdinError("init needs --objective with the engineering outcome in plain language.");
  }
  const taskId = options.taskId ? validateTaskId(options.taskId) : makeTaskId(objective);
  const existing = await readOptional(stateFile(config, taskId));
  if (existing !== null) {
    throw new AladdinError(`Task ${taskId} already exists. Run status --task ${taskId}.`);
  }
  const state = newState(taskId, objective, options.small ? "small" : "full");
  const directory = taskDir(config, taskId);
  await mkdir(directory, { recursive: true });
  await mkdir(path.dirname(stateFile(config, taskId)), { recursive: true });
  for (const name of TEMPLATE_FILES) {
    const source = path.join(config.templatesDir, name);
    const destination = path.join(directory, name);
    try {
      await copyFile(source, destination);
    } catch {
      throw new AladdinError(`Missing template ${source}.`);
    }
  }
  state.specPath = relative(config, path.join(directory, "Spec.md"));
  state.planPath = relative(config, path.join(directory, "Plan.md"));
  state.scratchpadPath = relative(config, path.join(directory, "Scratchpad.md"));
  state.reviewPath = relative(config, path.join(directory, "Review.md"));
  state.baselineGit = await captureBaseline(config.repoRoot);
  state.preExistingFiles = Object.keys(state.baselineGit.paths).sort();
  await saveState(config, state);
  return state;
}

export async function acceptSpec(config: Config, taskId: string): Promise<TaskState> {
  const state = await loadState(config, taskId);
  const text = await readRequired(absolute(config, state.specPath), "Spec.md");
  const report = validateSpec(text);
  state.blockingDecisions = report.blocking;
  if (!report.ok) {
    state.specAccepted = false;
    state.currentPhase = report.blocking.length > 0 ? "spec" : "spec";
    await saveState(config, state);
    const lines = [...report.errors, ...report.blocking.map((item) => `Ask the user: ${item}`)];
    throw new AladdinError(lines.join("\n"), report.blocking.length > 0 ? 2 : 1);
  }
  state.specAccepted = true;
  state.objective = report.objective || state.objective;
  state.currentPhase = "plan";
  await saveState(config, state);
  return state;
}

export async function acceptPlan(
  config: Config,
  taskId: string,
  options: { replan: boolean; note: string },
): Promise<TaskState> {
  const state = await loadState(config, taskId);
  if (state.mode === "full" && !state.specAccepted) {
    throw new AladdinError("Accept the spec before planning. Run: aladdin spec --task " + taskId, 2);
  }
  if (options.replan) {
    const decision = beginReplan(state, config.autonomy.replanAttempts, options.note || "Replan requested.");
    if (!decision.allowed) {
      state.currentPhase = "blocked";
      await saveState(config, state);
      await writeDiagnostic(path.join(config.stateDir, "reports"), state, decision.reason);
      throw new AladdinError(decision.reason, 2);
    }
  }
  const text = await readRequired(absolute(config, state.planPath), "Plan.md");
  const report = validatePlan(text);
  if (!report.ok) {
    await saveState(config, state);
    throw new AladdinError(report.errors.join("\n"));
  }
  state.risk = report.risk;
  state.implementationPlan = { phases: report.phases, skills: report.skills };
  state.pendingSteps = planSteps(report.phases);
  state.completedSteps = [];
  state.planAccepted = true;
  state.currentPhase = "preflight";
  state.review = { recorded: false, consistent: false };
  const scratchpadPath = absolute(config, state.scratchpadPath);
  const scratchpad = await readRequired(scratchpadPath, "Scratchpad.md");
  await writeFile(scratchpadPath, upsertSteps(scratchpad, state.pendingSteps, state.completedSteps), "utf8");
  await saveState(config, state);
  return state;
}

export async function preflightTask(config: Config, taskId: string): Promise<{ state: TaskState; checks: CheckResult[] }> {
  const state = await loadState(config, taskId);
  if (!state.planAccepted) {
    throw new AladdinError("Accept a plan before preflight.");
  }
  const checks = await runPreflight(config, state);
  const failed = checks.find((item) => item.required && item.status === "failed");
  state.currentPhase = failed ? (failed.id === "risk-gate" ? "blocked" : "preflight") : "implement";
  await saveState(config, state);
  if (failed) {
    throw new AladdinError(
      checks.map((item) => `${item.status}\t${item.id}\t${item.summary}`).join("\n"),
      failed.id === "risk-gate" ? 2 : 1,
    );
  }
  return { state, checks };
}

export async function verifyTask(
  config: Config,
  taskId: string,
  profile: string,
  skip: readonly string[],
): Promise<{ state: TaskState; checks: CheckResult[] }> {
  const state = await loadState(config, taskId);
  assertMayImplement(config, state);
  const checks = await runProfile(config, profile, skip);
  state.verificationResults = checks;
  const reasons: string[] = [];
  let blocked = false;
  for (const item of checks) {
    if (!item.required) {
      continue;
    }
    if (item.status === "passed") {
      clearCheckRetries(state, item.id);
      continue;
    }
    if (item.status === "skipped" || item.status === "not_configured" || item.status === "not_executed") {
      reasons.push(`${item.id} is ${item.status}. That is not a pass.`);
      continue;
    }
    const decision = recordVerificationFailure(
      state,
      item.id,
      item.output || item.summary,
      config.autonomy.correctionAttemptsPerFailure,
    );
    reasons.push(decision.reason);
    if (!decision.allowed) {
      blocked = true;
    }
  }
  const status = requiredStatus(checks);
  if (blocked) {
    state.currentPhase = "blocked";
    const decision = reasons.join(" ");
    await saveState(config, state);
    const diagnostic = await writeDiagnostic(path.join(config.stateDir, "reports"), state, decision);
    throw new AladdinError(`${decision}\nDiagnostic: ${diagnostic}`, 2);
  }
  state.currentPhase = status === "passed" ? "review" : "recover";
  await saveState(config, state);
  if (status !== "passed") {
    throw new AladdinError(
      [`Verification is ${status}.`, ...checks.map((item) => `${item.status}\t${item.id}\t${item.summary}`), ...reasons].join(
        "\n",
      ),
    );
  }
  return { state, checks };
}

export async function recoverTask(config: Config, taskId: string, checkId: string, note: string): Promise<TaskState> {
  const state = await loadState(config, taskId);
  if (!note.trim()) {
    throw new AladdinError("recover needs --note with the suspected cause and the change you will make.");
  }
  try {
    addInvestigationNote(state, checkId, note.trim());
  } catch (error) {
    throw new AladdinError(error instanceof Error ? error.message : "No failure was captured.");
  }
  const exhausted = state.failureHistory.some((entry) => entry.checkId === checkId && entry.allowed === false);
  state.currentPhase = exhausted ? "blocked" : "implement";
  await saveState(config, state);
  if (exhausted) {
    const diagnostic = await writeDiagnostic(
      path.join(config.stateDir, "reports"),
      state,
      `Correction limit reached for ${checkId}.`,
    );
    throw new AladdinError(`Blocked. Diagnostic: ${diagnostic}`, 2);
  }
  return state;
}

export async function tickTask(config: Config, taskId: string, query: string): Promise<TaskState> {
  const state = await loadState(config, taskId);
  let ticked;
  try {
    ticked = tickStep(state.pendingSteps, state.completedSteps, query);
  } catch (error) {
    throw new AladdinError(error instanceof Error ? error.message : "Could not tick a step.");
  }
  state.pendingSteps = ticked.pending;
  state.completedSteps = ticked.completed;
  const scratchpadPath = absolute(config, state.scratchpadPath);
  const scratchpad = await readRequired(scratchpadPath, "Scratchpad.md");
  await writeFile(scratchpadPath, upsertSteps(scratchpad, state.pendingSteps, state.completedSteps), "utf8");
  await saveState(config, state);
  return state;
}

export async function reviewTask(config: Config, taskId: string): Promise<{ state: TaskState; problems: string[] }> {
  const state = await loadState(config, taskId);
  const problems: string[] = [];
  const reviewText = await readRequired(absolute(config, state.reviewPath), "Review.md");
  let stories: { id: string }[] = [];
  if (state.specPath) {
    const specText = await readOptional(absolute(config, state.specPath));
    if (specText) {
      stories = validateSpec(specText).stories;
    }
  }
  const results = parseReview(reviewText);
  if (stories.length === 0 && !/^## Defects/m.test(reviewText)) {
    problems.push("Review needs a Defects section.");
  }
  for (const story of stories) {
    const found = results.find((item) => item.id === story.id);
    if (!found?.result) {
      problems.push(`${story.id} has no Result line.`);
      continue;
    }
    if (found.result === "pass" && !found.evidence) {
      problems.push(`${story.id} is marked pass without Evidence.`);
    }
  }
  const claimedPass = stories.length > 0 && stories.every((story) => results.find((item) => item.id === story.id)?.result === "pass");
  const verification = requiredStatus(state.verificationResults);
  if (claimedPass && verification !== "passed") {
    problems.push("Review marks the user stories pass, but required verification is not passed.");
  }
  if (verification !== "passed") {
    problems.push(`Required verification is ${verification}. A skipped or missing check is not a pass.`);
  }
  const planned = planFiles(state.implementationPlan.phases);
  const diff = await inspectDiff(config.repoRoot, state.baselineGit, config.protectedPaths, planned);
  state.filesChanged = diff.taskFiles;
  state.preExistingFiles = diff.preExisting;
  if (!state.approval.highRisk && diff.secretHits.length > 0) {
    problems.push(`Secret paths changed without approval: ${diff.secretHits.join(", ")}`);
  }
  if (!state.approval.highRisk && diff.protectedHits.length > 0) {
    problems.push(`Protected paths changed without approval: ${diff.protectedHits.join(", ")}`);
  }
  if (diff.escalated.length > 0) {
    state.risk = raiseRisk(state.risk, true);
    const tested = state.verificationResults.some((item) => item.kind === "test" && item.status === "passed");
    if (!tested) {
      problems.push("Escalated files changed (auth, migration, or proxy) without a passing test.");
    }
  }
  if (diff.headMoved) {
    problems.push("HEAD moved during the task. Aladdin left it in place.");
  }
  if (diff.gitStatus === "not_executed") {
    problems.push(`Git inspection did not run: ${diff.summary}`);
  }
  state.review = { recorded: true, consistent: problems.length === 0 };
  state.currentPhase = problems.length === 0 ? "report" : "review";
  await saveState(config, state);
  return { state, problems };
}

export async function reportTask(config: Config, taskId: string): Promise<{ state: TaskState; file: string; text: string }> {
  const state = await loadState(config, taskId);
  const text = renderReport(state);
  const file = await writeReport(path.join(config.stateDir, "reports"), state);
  if (outcome(state) === "complete") {
    state.currentPhase = "report";
    await saveState(config, state);
  }
  return { state, file, text };
}

export async function approveTask(config: Config, taskId: string, confirm: string, note: string): Promise<TaskState> {
  if (confirm !== "HIGH") {
    throw new AladdinError("Refusing approval. A person re-runs this command with --confirm HIGH.", 2);
  }
  const state = await loadState(config, taskId);
  state.approval = { highRisk: true, at: new Date().toISOString(), note };
  if (state.currentPhase === "blocked") {
    state.currentPhase = "preflight";
  }
  await saveState(config, state);
  return state;
}

export async function skillList(config: Config): Promise<string> {
  const skills = await discoverSkills(config.aladdinDir);
  if (skills.length === 0) {
    return "No skills found under .agents/skills.\n";
  }
  return skills.map((skill) => `${skill.name}\t${skill.description}`).join("\n") + "\n";
}

export async function discoveryList(config: Config): Promise<string> {
  const found = await discoverCommands(config);
  if (found.length === 0) {
    return "not_configured\tNo safe verification command was discovered.\n";
  }
  return found.map((item) => `discovered\t${item.id}\t${item.argv.join(" ")}\t${item.cwd}`).join("\n") + "\n";
}

export async function evaluateCases(config: Config): Promise<{ ok: boolean; text: string }> {
  const dir = path.join(config.aladdinDir, "evals", "cases");
  const cases = await loadCases(dir);
  const lines = ["# Aladdin benchmark report", "", `Cases found: ${cases.length}`, ""];
  let ok = cases.length >= 10;
  if (cases.length < 10) {
    lines.push("The benchmark needs at least 10 case files.");
    ok = false;
  }
  for (const item of cases) {
    if (item.missing.length > 0) {
      ok = false;
      lines.push(`- ${item.id || item.file}: missing ${item.missing.join(", ")}`);
    } else {
      lines.push(`- ${item.id}: ${item.title} (risk ${item.risk}; skills ${item.skills.join(", ")})`);
    }
  }
  lines.push(
    "",
    "## What this run measured",
    "Case files are scenarios for Antigravity. This command checks that each scenario is complete enough to run.",
    "Harness behavior (pass, fail, skip, retry limits, protected paths, preserved edits, report accuracy) is measured by `pnpm test` in `aladdin/`.",
    "A skipped verification check is not a pass.",
    "",
    `Result: ${ok ? "cases complete" : "cases incomplete"}`,
    "",
  );
  const text = lines.join("\n");
  const report = path.join(config.aladdinDir, "evals", "BENCHMARK_REPORT.md");
  await mkdir(path.dirname(report), { recursive: true });
  await writeFile(report, text, "utf8");
  return { ok, text };
}

function stateFile(config: Config, taskId: string): string {
  return path.join(config.stateDir, "state", `${taskId}.json`);
}

function absolute(config: Config, stored: string): string {
  return path.resolve(config.repoRoot, stored);
}

function relative(config: Config, file: string): string {
  return path.relative(config.repoRoot, file);
}

async function readRequired(file: string, label: string): Promise<string> {
  const text = await readOptional(file);
  if (text === null) {
    throw new AladdinError(`Missing ${label} at ${file}.`);
  }
  return text;
}

async function readOptional(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}
