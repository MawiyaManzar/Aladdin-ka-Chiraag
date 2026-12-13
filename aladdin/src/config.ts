import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

import { AladdinError } from "./errors.js";

const META = /[\n\r|&;<>`$]/;

export const ALLOWED_BINARIES = [
  "npm",
  "npx",
  "node",
  "pnpm",
  "yarn",
  "python",
  "python3",
  "pytest",
  "ruff",
  "git",
  "go",
  "cargo",
  "dotnet",
  "tsc",
  "tsx",
] as const;

const CommandSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["test", "typecheck", "lint", "e2e", "build", "custom"]).default("test"),
  cwd: z.string().min(1).default("."),
  argv: z.array(z.string().min(1)).min(1),
  required: z.boolean().default(true),
  timeoutSeconds: z.number().int().positive().max(1800).optional(),
});

export const VerificationSchema = z
  .object({
    timeoutSeconds: z.number().int().positive().max(1800).default(300),
    profiles: z.record(z.string(), z.array(z.string().min(1))),
    commands: z.array(CommandSchema),
  })
  .superRefine((value, context) => {
    const known = new Set(value.commands.map((command) => command.id));
    const seen = new Set<string>();
    for (const command of value.commands) {
      if (seen.has(command.id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate verification command id: ${command.id}`,
        });
      }
      seen.add(command.id);
      const problem = argvProblem(command.argv);
      if (problem) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    }
    for (const [profile, ids] of Object.entries(value.profiles)) {
      for (const id of ids) {
        if (id !== "$discovered" && !known.has(id)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Profile ${profile} references unknown command ${id}`,
          });
        }
      }
    }
  });

const LevelSchema = z.object({
  proceed: z.boolean(),
  testsRequired: z.boolean(),
  approvalRequired: z.boolean(),
});

export const AutonomySchema = z.object({
  correctionAttemptsPerFailure: z.number().int().nonnegative(),
  replanAttempts: z.number().int().nonnegative(),
  levels: z.object({
    low: LevelSchema,
    medium: LevelSchema,
    high: LevelSchema,
  }),
  highRiskOperations: z.array(z.string()).default([]),
});

export const ProtectedSchema = z.object({
  deny: z.array(z.string()),
  secrets: z.array(z.string()),
  escalate: z.array(z.string()).default([]),
});

const HarnessSchema = z.object({
  version: z.literal(1),
  repoRoot: z.string().default(".."),
  stateDir: z.string().default(".aladdin"),
  templatesDir: z.string().default("templates"),
  discoveryRoots: z.array(z.string()).default(["."]),
  policies: z.object({
    autonomy: z.string(),
    protectedPaths: z.string(),
    verification: z.string(),
  }),
});

export type Verification = z.infer<typeof VerificationSchema>;
export type CommandSpec = Verification["commands"][number];
export type Autonomy = z.infer<typeof AutonomySchema>;
export type ProtectedPaths = z.infer<typeof ProtectedSchema>;

export interface Config {
  aladdinDir: string;
  repoRoot: string;
  stateDir: string;
  templatesDir: string;
  discoveryRoots: string[];
  autonomy: Autonomy;
  protectedPaths: ProtectedPaths;
  verification: Verification;
  configPath: string;
}

export function argvProblem(argv: readonly string[]): string | null {
  const [binary] = argv;
  if (!binary || argv.some((part) => part.trim() === "")) {
    return "A verification command argv must be a non-empty list of strings.";
  }
  for (const part of argv) {
    if (META.test(part)) {
      return "Verification argv contains shell syntax. Pass one argument per list item. Aladdin does not run a shell.";
    }
  }
  if (!isAllowedProgram(binary)) {
    return `Refusing to run ${JSON.stringify(binary)}. Use an allowed program or a relative path inside the repository.`;
  }
  return null;
}

export function assertArgv(argv: readonly string[]): void {
  const problem = argvProblem(argv);
  if (problem) {
    throw new AladdinError(problem);
  }
}

export function isAllowedProgram(token: string): boolean {
  if (token.startsWith("~")) {
    return false;
  }
  const base = path.basename(token);
  if ((ALLOWED_BINARIES as readonly string[]).includes(base) && !token.includes("..")) {
    return !path.isAbsolute(token) || (ALLOWED_BINARIES as readonly string[]).includes(base);
  }
  if (path.isAbsolute(token) || token.split(/[\\/]/).includes("..")) {
    return false;
  }
  return token.includes("/") || token.includes("\\");
}

export async function findConfig(start?: string): Promise<string> {
  let cursor = path.resolve(start ?? process.cwd());
  if (path.basename(cursor) === "harness.config.json") {
    return cursor;
  }
  for (;;) {
    const direct = path.join(cursor, "harness.config.json");
    const nested = path.join(cursor, "aladdin", "harness.config.json");
    if (await exists(direct)) {
      return direct;
    }
    if (await exists(nested)) {
      return nested;
    }
    if (await exists(path.join(cursor, ".git"))) {
      break;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }
  throw new AladdinError(
    "Could not find harness.config.json. Run this from the repository, or pass --config /path/to/harness.config.json.",
  );
}

export async function loadConfig(configPath?: string): Promise<Config> {
  const resolved = configPath ? path.resolve(configPath) : await findConfig();
  const aladdinDir = path.dirname(resolved);
  const harness = await readJson(resolved, HarnessSchema);
  const repoRoot = path.resolve(aladdinDir, harness.repoRoot);
  const stateDir = path.resolve(repoRoot, harness.stateDir);
  const templatesDir = path.resolve(aladdinDir, harness.templatesDir);
  assertInside(repoRoot, stateDir, "stateDir");
  const discoveryRoots = harness.discoveryRoots.map((root) => {
    const full = path.resolve(repoRoot, root);
    assertInside(repoRoot, full, `discovery root ${root}`);
    return full;
  });
  const autonomy = await readJson(path.resolve(aladdinDir, harness.policies.autonomy), AutonomySchema);
  const protectedPaths = await readJson(
    path.resolve(aladdinDir, harness.policies.protectedPaths),
    ProtectedSchema,
  );
  const verification = await readJson(
    path.resolve(aladdinDir, harness.policies.verification),
    VerificationSchema,
  );
  for (const command of verification.commands) {
    const cwd = path.resolve(repoRoot, command.cwd);
    assertInside(repoRoot, cwd, `command ${command.id} cwd`);
  }
  return {
    aladdinDir,
    repoRoot,
    stateDir,
    templatesDir,
    discoveryRoots,
    autonomy,
    protectedPaths,
    verification,
    configPath: resolved,
  };
}

export function assertInside(root: string, candidate: string, label: string): void {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new AladdinError(`${label} must stay inside the repository.`);
  }
}

async function readJson<S extends z.ZodTypeAny>(file: string, schema: S): Promise<z.output<S>> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    throw new AladdinError(`Missing configuration file: ${file}`);
  }
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid JSON";
    throw new AladdinError(`${file} is not valid JSON: ${message}`);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new AladdinError(`${file}: ${detail}`);
  }
  return parsed.data;
}

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}
