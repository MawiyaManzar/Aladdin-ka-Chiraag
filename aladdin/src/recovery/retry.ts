import type { FailureRecord, TaskState } from "../types.js";
import { tail } from "../redact.js";

export interface RetryDecision {
  allowed: boolean;
  attempt: number;
  limit: number;
  reason: string;
}

/**
 * The first failing verify captures output and does not consume a correction.
 * Each later failure of the same check consumes one of the three corrections.
 */
export function recordVerificationFailure(
  state: TaskState,
  checkId: string,
  output: string,
  limit: number,
): RetryDecision {
  const seen = state.failureHistory.some(
    (entry) => entry.checkId === checkId && (entry.kind === "capture" || entry.kind === "correction"),
  );
  if (!seen) {
    remember(state, {
      checkId,
      attempt: 0,
      kind: "capture",
      output: tail(output),
      note: "Failure captured. Inspect the output, change the cause, then run verify again.",
      allowed: true,
      at: new Date().toISOString(),
    });
    return {
      allowed: true,
      attempt: 0,
      limit,
      reason: `Captured the failure of ${checkId}. This observation is not a correction attempt.`,
    };
  }
  const used = state.retriesByCheck[checkId] ?? 0;
  if (used >= limit) {
    remember(state, {
      checkId,
      attempt: used,
      kind: "correction",
      output: tail(output),
      note: "Correction limit reached.",
      allowed: false,
      at: new Date().toISOString(),
    });
    return {
      allowed: false,
      attempt: used,
      limit,
      reason: `Correction limit reached for ${checkId} (${used}/${limit}). Stop. Do not delete a test or weaken a check to get a pass.`,
    };
  }
  const attempt = used + 1;
  state.retriesByCheck[checkId] = attempt;
  state.retryCount += 1;
  remember(state, {
    checkId,
    attempt,
    kind: "correction",
    output: tail(output),
    note: "",
    allowed: true,
    at: new Date().toISOString(),
  });
  return {
    allowed: true,
    attempt,
    limit,
    reason: `Correction ${attempt}/${limit} recorded for ${checkId}.`,
  };
}

export function clearCheckRetries(state: TaskState, checkId: string): void {
  delete state.retriesByCheck[checkId];
}

export function beginReplan(state: TaskState, limit: number, note: string): RetryDecision {
  const used = state.replanCount;
  if (used >= limit) {
    remember(state, {
      checkId: "replan",
      attempt: used,
      kind: "replan",
      output: "",
      note,
      allowed: false,
      at: new Date().toISOString(),
    });
    return {
      allowed: false,
      attempt: used,
      limit,
      reason: `Replan limit reached (${used}/${limit}). Ask a person before changing the plan again.`,
    };
  }
  const attempt = used + 1;
  state.replanCount = attempt;
  remember(state, {
    checkId: "replan",
    attempt,
    kind: "replan",
    output: "",
    note,
    allowed: true,
    at: new Date().toISOString(),
  });
  return {
    allowed: true,
    attempt,
    limit,
    reason: `Replan ${attempt}/${limit} recorded.`,
  };
}

export function addInvestigationNote(state: TaskState, checkId: string, note: string): void {
  const prior = [...state.failureHistory].reverse().find((entry) => entry.checkId === checkId);
  if (!prior) {
    throw new Error(`No failure has been captured for ${checkId}. Run verify before recover.`);
  }
  remember(state, {
    checkId,
    attempt: prior.attempt,
    kind: "note",
    output: "",
    note,
    allowed: prior.allowed,
    at: new Date().toISOString(),
  });
}

function remember(state: TaskState, entry: FailureRecord): void {
  state.failureHistory.push(entry);
}
