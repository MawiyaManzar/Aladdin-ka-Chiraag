import type { ProtectedPaths } from "../config.js";
import { captureBaseline } from "./inspect.js";
import { matchesAny } from "../policy/match.js";
import type { GitBaseline } from "../types.js";

export interface DiffReport {
  gitStatus: "passed" | "failed" | "not_executed";
  taskFiles: string[];
  preExisting: string[];
  touchedPreExisting: string[];
  protectedHits: string[];
  secretHits: string[];
  escalated: string[];
  unplanned: string[];
  headMoved: boolean;
  summary: string;
}

export async function inspectDiff(
  repoRoot: string,
  baseline: GitBaseline | undefined,
  protectedPaths: ProtectedPaths,
  planned: readonly string[] = [],
): Promise<DiffReport> {
  const current = await captureBaseline(repoRoot);
  if (!current.available) {
    return empty("not_executed", current.reason || "Git inspection did not run.");
  }
  if (!baseline?.available) {
    return empty(
      "not_executed",
      "No baseline snapshot. Run init before editing so pre-existing changes stay distinct.",
    );
  }

  const report: DiffReport = {
    gitStatus: "passed",
    taskFiles: [],
    preExisting: Object.keys(baseline.paths).sort(),
    touchedPreExisting: [],
    protectedHits: [],
    secretHits: [],
    escalated: [],
    unplanned: [],
    headMoved: Boolean(baseline.head && current.head && baseline.head !== current.head),
    summary: "",
  };

  const names = new Set([...Object.keys(baseline.paths), ...Object.keys(current.paths)]);
  for (const rel of [...names].sort()) {
    const before = baseline.paths[rel];
    const after = current.paths[rel];
    if (before && after && before.fingerprint === after.fingerprint && before.status === after.status) {
      continue;
    }
    if (before && (!after || before.fingerprint !== after.fingerprint)) {
      report.touchedPreExisting.push(rel);
      report.taskFiles.push(rel);
    } else if (after && !before) {
      report.taskFiles.push(rel);
    }
  }

  for (const rel of report.taskFiles) {
    if (matchesAny(rel, protectedPaths.secrets)) {
      report.secretHits.push(rel);
    } else if (matchesAny(rel, protectedPaths.deny)) {
      report.protectedHits.push(rel);
    }
    if (matchesAny(rel, protectedPaths.escalate)) {
      report.escalated.push(rel);
    }
    if (planned.length > 0 && !isPlanned(rel, planned)) {
      report.unplanned.push(rel);
    }
  }

  if (report.secretHits.length > 0 || report.protectedHits.length > 0 || report.headMoved) {
    report.gitStatus = "failed";
  }
  const parts = [`${report.taskFiles.length} task file(s)`];
  if (report.preExisting.length > 0) {
    parts.push(`${report.preExisting.length} pre-existing dirty path(s) preserved`);
  }
  if (report.secretHits.length > 0) {
    parts.push(`secrets touched: ${report.secretHits.join(", ")}`);
  }
  if (report.protectedHits.length > 0) {
    parts.push(`protected paths: ${report.protectedHits.join(", ")}`);
  }
  if (report.headMoved) {
    parts.push("HEAD moved during the task");
  }
  report.summary = parts.join("; ");
  return report;
}

function isPlanned(rel: string, planned: readonly string[]): boolean {
  const normal = rel.replace(/\\/g, "/");
  return planned.some((item) => {
    const pattern = item.replace(/\\/g, "/").replace(/\/$/, "");
    return normal === pattern || normal.startsWith(`${pattern}/`);
  });
}

function empty(gitStatus: DiffReport["gitStatus"], summary: string): DiffReport {
  return {
    gitStatus,
    taskFiles: [],
    preExisting: [],
    touchedPreExisting: [],
    protectedHits: [],
    secretHits: [],
    escalated: [],
    unplanned: [],
    headMoved: false,
    summary,
  };
}
