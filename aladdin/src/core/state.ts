import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import type { Config } from "../config.js";
import { AladdinError } from "../errors.js";
import { redact } from "../redact.js";
import { CHECK_STATUSES, PHASES, type TaskState } from "../types.js";

const TASK_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

const CheckSchema = z.object({
  id: z.string(),
  status: z.enum(CHECK_STATUSES),
  summary: z.string(),
  command: z.array(z.string()),
  cwd: z.string(),
  exitCode: z.number().int().nullable(),
  output: z.string(),
  required: z.boolean(),
  kind: z.string(),
});

const StateSchema = z.object({
  taskId: z.string(),
  objective: z.string(),
  mode: z.enum(["full", "small"]),
  currentPhase: z.enum(PHASES),
  risk: z.enum(["low", "medium", "high"]),
  specAccepted: z.boolean(),
  planAccepted: z.boolean(),
  specPath: z.string(),
  planPath: z.string(),
  scratchpadPath: z.string(),
  reviewPath: z.string(),
  implementationPlan: z.object({
    phases: z.array(
      z.object({
        number: z.number().int(),
        title: z.string(),
        goal: z.string(),
        files: z.array(z.string()),
        verification: z.string(),
        validation: z.string(),
        doneWhen: z.array(z.string()),
      }),
    ),
    skills: z.array(z.string()),
  }),
  completedSteps: z.array(z.string()),
  pendingSteps: z.array(z.string()),
  filesChanged: z.array(z.string()),
  preExistingFiles: z.array(z.string()),
  baselineGit: z.object({
    available: z.boolean(),
    reason: z.string(),
    head: z.string().nullable(),
    paths: z.record(
      z.string(),
      z.object({
        status: z.string(),
        fingerprint: z.string(),
      }),
    ),
    capturedAt: z.string(),
  }),
  verificationResults: z.array(CheckSchema),
  failureHistory: z.array(
    z.object({
      checkId: z.string(),
      attempt: z.number().int(),
      kind: z.enum(["capture", "correction", "replan", "note"]),
      output: z.string(),
      note: z.string(),
      allowed: z.boolean(),
      at: z.string(),
    }),
  ),
  retryCount: z.number().int(),
  replanCount: z.number().int(),
  retriesByCheck: z.record(z.string(), z.number().int()),
  blockingDecisions: z.array(z.string()),
  approval: z.object({
    highRisk: z.boolean(),
    at: z.string().optional(),
    note: z.string().optional(),
  }),
  review: z.object({
    recorded: z.boolean(),
    consistent: z.boolean(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export function validateTaskId(taskId: string): string {
  if (!TASK_ID.test(taskId)) {
    throw new AladdinError(
      "Task id must be 1-81 characters of letters, numbers, dots, underscores, or hyphens.",
    );
  }
  return taskId;
}

export function makeTaskId(objective: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const slug = objective.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
  return validateTaskId(`${stamp}-${slug || "task"}`.slice(0, 81));
}

export function emptyBaseline(): TaskState["baselineGit"] {
  return { available: false, reason: "", head: null, paths: {}, capturedAt: "" };
}

export function newState(taskId: string, objective: string, mode: "full" | "small"): TaskState {
  const now = new Date().toISOString();
  return {
    taskId,
    objective,
    mode,
    currentPhase: mode === "small" ? "plan" : "spec",
    risk: "low",
    specAccepted: mode === "small",
    planAccepted: false,
    specPath: "",
    planPath: "",
    scratchpadPath: "",
    reviewPath: "",
    implementationPlan: { phases: [], skills: [] },
    completedSteps: [],
    pendingSteps: [],
    filesChanged: [],
    preExistingFiles: [],
    baselineGit: emptyBaseline(),
    verificationResults: [],
    failureHistory: [],
    retryCount: 0,
    replanCount: 0,
    retriesByCheck: {},
    blockingDecisions: [],
    approval: { highRisk: false },
    review: { recorded: false, consistent: false },
    createdAt: now,
    updatedAt: now,
  };
}

export function statePath(config: Config, taskId: string): string {
  return path.join(config.stateDir, "state", `${validateTaskId(taskId)}.json`);
}

export function taskDir(config: Config, taskId: string): string {
  return path.join(config.stateDir, "tasks", validateTaskId(taskId));
}

export async function loadState(config: Config, taskId: string): Promise<TaskState> {
  const file = statePath(config, taskId);
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    throw new AladdinError(
      `No task state for ${taskId}. Run: pnpm aladdin init --objective "..."`,
    );
  }
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid JSON";
    throw new AladdinError(`Task state is unreadable: ${file} (${message})`);
  }
  const parsed = StateSchema.safeParse(data);
  if (!parsed.success || parsed.data.taskId !== taskId) {
    throw new AladdinError(`Task state does not match ${taskId}.`);
  }
  return parsed.data;
}

export async function saveState(config: Config, state: TaskState): Promise<string> {
  const sanitized = sanitize(state);
  const parsed = StateSchema.safeParse(sanitized);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new AladdinError(`Refusing to save invalid task state: ${detail}`);
  }
  const next = { ...parsed.data, updatedAt: new Date().toISOString() };
  const file = statePath(config, next.taskId);
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await rename(temporary, file);
  return file;
}

function sanitize(state: TaskState): TaskState {
  return {
    ...state,
    objective: redact(state.objective),
    blockingDecisions: state.blockingDecisions.map((item) => redact(item)),
    failureHistory: state.failureHistory.map((entry) => ({
      ...entry,
      output: redact(entry.output),
      note: redact(entry.note),
    })),
    verificationResults: state.verificationResults.map((result) => ({
      ...result,
      output: redact(result.output),
      summary: redact(result.summary),
    })),
  };
}
