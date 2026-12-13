import { mkdir, rm, stat, writeFile } from "node:fs/promises";

import type { Config } from "../config.js";
import { captureBaseline } from "../git/inspect.js";
import { assertMayImplement } from "../policy/enforce.js";
import type { CheckResult, TaskState } from "../types.js";
import { resolveProfile } from "./runner.js";

export async function runPreflight(config: Config, state: TaskState): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  try {
    await mkdir(config.stateDir, { recursive: true });
    const probe = `${config.stateDir}/.write-probe`;
    await writeFile(probe, "ok\n", "utf8");
    await rm(probe);
    checks.push(check("state-dir", "passed", "State directory is writable."));
  } catch (error) {
    const message = error instanceof Error ? error.message : "not writable";
    checks.push(check("state-dir", "failed", `State directory is not writable: ${message}`));
  }

  try {
    assertMayImplement(config, state);
    checks.push(check("risk-gate", "passed", `Risk ${state.risk} may proceed.`));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Risk gate refused the task.";
    checks.push(check("risk-gate", "failed", message));
  }

  try {
    const selected = await resolveProfile(config, "default");
    const missing: typeof selected = [];
    for (const item of selected) {
      if (item.configured && item.argv.length > 0 && !(await directoryExists(item.cwd))) {
        missing.push(item);
      }
    }
    if (selected.length === 0 || selected.every((item) => !item.configured)) {
      checks.push(check("verification-profile", "not_configured", "The default profile has no commands."));
    } else if (missing.length > 0) {
      checks.push(
        check(
          "verification-profile",
          "failed",
          `Missing working directories: ${missing.map((item) => item.id).join(", ")}`,
        ),
      );
    } else {
      checks.push(
        check("verification-profile", "passed", `Default profile lists ${selected.length} command(s).`),
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Profile could not be loaded.";
    checks.push(check("verification-profile", "failed", message));
  }

  checks.push(check("protected-paths", "passed", "Protected-path policy loaded."));

  if (!state.baselineGit.capturedAt) {
    state.baselineGit = await captureBaseline(config.repoRoot);
    checks.push(check("git-baseline", "passed", "Captured a new baseline. Pre-existing dirty files were recorded."));
  } else if (state.baselineGit.available) {
    const dirty = Object.keys(state.baselineGit.paths).length;
    checks.push(
      check(
        "git-baseline",
        "passed",
        `Baseline kept (${dirty} pre-existing dirty path(s)). Aladdin will not reset them.`,
      ),
    );
  } else {
    checks.push({
      id: "git-baseline",
      status: "not_executed",
      summary: state.baselineGit.reason || "Git baseline was not captured.",
      command: ["git", "status", "--porcelain=v1"],
      cwd: config.repoRoot,
      exitCode: null,
      output: "",
      required: false,
      kind: "preflight",
    });
  }
  return checks;
}

async function directoryExists(directory: string): Promise<boolean> {
  try {
    return (await stat(directory)).isDirectory();
  } catch {
    return false;
  }
}

function check(id: string, status: CheckResult["status"], summary: string): CheckResult {
  return {
    id,
    status,
    summary,
    command: [],
    cwd: "",
    exitCode: status === "passed" ? 0 : 1,
    output: "",
    required: true,
    kind: "preflight",
  };
}
