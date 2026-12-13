import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { TaskState } from "../types.js";
import { requiredStatus } from "../types.js";

export type Outcome = "complete" | "incomplete" | "blocked";

export function outcome(state: TaskState): Outcome {
  if (state.currentPhase === "blocked" || state.blockingDecisions.length > 0) {
    return "blocked";
  }
  if (state.risk === "high" && !state.approval.highRisk) {
    return "blocked";
  }
  if (state.mode === "full" && !state.specAccepted) {
    return "incomplete";
  }
  if (!state.planAccepted || state.pendingSteps.length > 0 || !state.review.consistent) {
    return "incomplete";
  }
  if (requiredStatus(state.verificationResults) !== "passed") {
    return "incomplete";
  }
  return "complete";
}

export function renderReport(state: TaskState): string {
  const status = outcome(state);
  const lines = [
    "# Completion report",
    "",
    "## Task",
    `- Id: ${state.taskId}`,
    `- Objective: ${state.objective}`,
    `- Mode: ${state.mode}`,
    `- Risk: ${state.risk}`,
    `- Phase: ${state.currentPhase}`,
    `- Updated: ${state.updatedAt}`,
    "",
    "## Outcome",
    status,
    "",
    outcomeSentence(status),
    "",
    "## Verification",
  ];
  if (state.verificationResults.length === 0) {
    lines.push("- not_executed: no verification command was recorded.");
  }
  for (const item of state.verificationResults) {
    lines.push(
      `- ${item.status}: ${item.id} (required=${item.required}, exit=${item.exitCode ?? "none"})`,
    );
    if (item.command.length > 0) {
      lines.push(`  - command: ${item.command.join(" ")}`);
    }
    if (item.summary) {
      lines.push(`  - summary: ${item.summary}`);
    }
  }
  lines.push("", "## Files");
  lines.push(
    `- Changed during this task: ${state.filesChanged.length > 0 ? state.filesChanged.join(", ") : "(none recorded)"}`,
  );
  lines.push(
    `- Pre-existing dirty paths: ${state.preExistingFiles.length > 0 ? state.preExistingFiles.join(", ") : "(none recorded)"}`,
  );
  lines.push("", "## Steps");
  if (state.completedSteps.length === 0 && state.pendingSteps.length === 0) {
    lines.push("- not_executed: no plan steps were recorded.");
  }
  for (const step of state.completedSteps) {
    lines.push(`- done: ${step}`);
  }
  for (const step of state.pendingSteps) {
    lines.push(`- pending: ${step}`);
  }
  lines.push("", "## Retries", `- Corrections recorded: ${state.retryCount}`, `- Replans recorded: ${state.replanCount}`);
  for (const entry of state.failureHistory) {
    lines.push(`- ${entry.checkId} ${entry.kind} ${entry.attempt}: ${entry.allowed ? "allowed" : "blocked"}`);
  }
  lines.push("", "## Blocking decisions");
  if (state.blockingDecisions.length === 0) {
    lines.push("- None.");
  }
  for (const item of state.blockingDecisions) {
    lines.push(`- ${item}`);
  }
  lines.push("", "## Pre-existing changes", "Aladdin does not reset, clean, or commit the worktree.", "");
  return lines.join("\n");
}

export function renderDiagnostic(state: TaskState, decision: string): string {
  const lines = [
    "# Diagnostic report",
    "",
    `- Task: ${state.taskId}`,
    `- Written: ${new Date().toISOString()}`,
    "",
    "## Error",
    decision,
    "",
    "## Investigation",
  ];
  if (state.failureHistory.length === 0) {
    lines.push("- No investigation notes were recorded.");
  }
  for (const entry of state.failureHistory) {
    lines.push(`### ${entry.checkId} ${entry.kind} ${entry.attempt}`, entry.note || "(no note)");
    if (entry.output.trim()) {
      lines.push("", "```", entry.output.trim(), "```", "");
    }
  }
  lines.push(
    "## Attempted solutions",
    "The notes above are the attempts that were recorded. Unrecorded edits are not listed.",
    "",
    "## Remaining decision",
    decision,
    "",
  );
  return lines.join("\n");
}

export async function writeReport(directory: string, state: TaskState): Promise<string> {
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, `${state.taskId}.md`);
  await writeFile(file, renderReport(state), "utf8");
  return file;
}

export async function writeDiagnostic(directory: string, state: TaskState, decision: string): Promise<string> {
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, `${state.taskId}-blocked.md`);
  await writeFile(file, renderDiagnostic(state, decision), "utf8");
  return file;
}

function outcomeSentence(status: Outcome): string {
  if (status === "complete") {
    return "Every required verification result is passed, the review matches those results, and no step is pending.";
  }
  if (status === "blocked") {
    return "A person has to decide before this task can continue. A skipped check was not counted as a pass.";
  }
  return "This task is not complete. A missing, skipped, failed, or unrun required check is not a pass.";
}
