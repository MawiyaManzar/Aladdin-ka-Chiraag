import type { Config } from "../config.js";
import { AladdinError } from "../errors.js";
import type { Risk, TaskState } from "../types.js";

/** Block implementation when the plan's risk level requires a person. */
export function assertMayImplement(config: Config, state: TaskState): void {
  const level = config.autonomy.levels[state.risk];
  if (level.approvalRequired && !state.approval.highRisk) {
    throw new AladdinError(
      "This plan is high risk. A person runs `aladdin approve --task <id> --confirm HIGH` before implementation or verification.",
      2,
    );
  }
}

export function raiseRisk(current: Risk, escalated: boolean): Risk {
  if (!escalated || current === "high") {
    return current;
  }
  if (current === "low") {
    return "medium";
  }
  return current;
}
