export const CHECK_STATUSES = [
  "passed",
  "failed",
  "skipped",
  "not_configured",
  "not_executed",
] as const;

export type CheckStatus = (typeof CHECK_STATUSES)[number];

export const PHASES = [
  "spec",
  "plan",
  "preflight",
  "implement",
  "verify",
  "recover",
  "review",
  "report",
  "blocked",
] as const;

export type Phase = (typeof PHASES)[number];

export type Risk = "low" | "medium" | "high";

export interface CheckResult {
  id: string;
  status: CheckStatus;
  summary: string;
  command: string[];
  cwd: string;
  exitCode: number | null;
  output: string;
  required: boolean;
  kind: string;
}

export interface GitPathState {
  status: string;
  fingerprint: string;
}

export interface GitBaseline {
  available: boolean;
  reason: string;
  head: string | null;
  paths: Record<string, GitPathState>;
  capturedAt: string;
}

export interface PlanPhase {
  number: number;
  title: string;
  goal: string;
  files: string[];
  verification: string;
  validation: string;
  doneWhen: string[];
}

export interface FailureRecord {
  checkId: string;
  attempt: number;
  kind: "capture" | "correction" | "replan" | "note";
  output: string;
  note: string;
  allowed: boolean;
  at: string;
}

export interface TaskState {
  taskId: string;
  objective: string;
  mode: "full" | "small";
  currentPhase: Phase;
  risk: Risk;
  specAccepted: boolean;
  planAccepted: boolean;
  specPath: string;
  planPath: string;
  scratchpadPath: string;
  reviewPath: string;
  implementationPlan: {
    phases: PlanPhase[];
    skills: string[];
  };
  completedSteps: string[];
  pendingSteps: string[];
  filesChanged: string[];
  preExistingFiles: string[];
  baselineGit: GitBaseline;
  verificationResults: CheckResult[];
  failureHistory: FailureRecord[];
  retryCount: number;
  replanCount: number;
  retriesByCheck: Record<string, number>;
  blockingDecisions: string[];
  approval: {
    highRisk: boolean;
    at?: string;
    note?: string;
  };
  review: {
    recorded: boolean;
    consistent: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

const STATUS_RANK: CheckStatus[] = [
  "failed",
  "not_executed",
  "not_configured",
  "skipped",
  "passed",
];

/** The status that must not be reported as success. */
export function worstStatus(statuses: readonly CheckStatus[]): CheckStatus {
  if (statuses.length === 0) {
    return "not_executed";
  }
  for (const status of STATUS_RANK) {
    if (statuses.includes(status)) {
      return status;
    }
  }
  return "not_executed";
}

export function requiredStatus(results: readonly CheckResult[]): CheckStatus {
  return worstStatus(results.filter((item) => item.required).map((item) => item.status));
}
