import { constants } from "node:fs";
import { access } from "node:fs/promises";
import path from "node:path";
import { execa } from "execa";

import { type Config, assertArgv } from "../config.js";
import { AladdinError } from "../errors.js";
import { tail } from "../redact.js";
import type { CheckResult } from "../types.js";
import { discoverCommands } from "./discover.js";

interface Runnable {
  id: string;
  kind: string;
  cwd: string;
  argv: string[];
  required: boolean;
  timeoutSeconds: number;
  configured: boolean;
}

export async function runProfile(
  config: Config,
  profile: string,
  skip: readonly string[] = [],
): Promise<CheckResult[]> {
  const selected = await resolveProfile(config, profile);
  if (selected.length === 0) {
    return [
      {
        id: profile,
        status: "not_configured",
        summary: `Profile ${profile} has no commands.`,
        command: [],
        cwd: config.repoRoot,
        exitCode: null,
        output: "",
        required: true,
        kind: "profile",
      },
    ];
  }
  const skipped = new Set(skip);
  const results: CheckResult[] = [];
  for (const command of selected) {
    results.push(await runOne(command, skipped.has(command.id)));
  }
  return results;
}

export async function resolveProfile(config: Config, profile: string): Promise<Runnable[]> {
  const ids = config.verification.profiles[profile];
  if (!ids) {
    const known = Object.keys(config.verification.profiles).sort().join(", ") || "(none)";
    throw new AladdinError(`Unknown verification profile ${JSON.stringify(profile)}. Known profiles: ${known}`);
  }
  const resolved: Runnable[] = [];
  for (const id of ids) {
    if (id === "$discovered") {
      const discovered = await discoverCommands(config);
      if (discovered.length === 0) {
        resolved.push({
          id: "discovered",
          kind: "test",
          cwd: config.repoRoot,
          argv: [],
          required: true,
          timeoutSeconds: config.verification.timeoutSeconds,
          configured: false,
        });
      }
      for (const command of discovered) {
        resolved.push({
          id: command.id,
          kind: command.kind,
          cwd: path.resolve(config.repoRoot, command.cwd),
          argv: command.argv,
          required: command.required,
          timeoutSeconds: command.timeoutSeconds ?? config.verification.timeoutSeconds,
          configured: true,
        });
      }
      continue;
    }
    const command = config.verification.commands.find((item) => item.id === id);
    if (!command) {
      throw new AladdinError(`Profile ${profile} references unknown command ${id}.`);
    }
    resolved.push({
      id: command.id,
      kind: command.kind,
      cwd: path.resolve(config.repoRoot, command.cwd),
      argv: command.argv,
      required: command.required,
      timeoutSeconds: command.timeoutSeconds ?? config.verification.timeoutSeconds,
      configured: true,
    });
  }
  return resolved;
}

async function runOne(command: Runnable, skipped: boolean): Promise<CheckResult> {
  if (!command.configured || command.argv.length === 0) {
    return result(command, "not_configured", "No verification command is configured for this check.", null, "");
  }
  assertArgv(command.argv);
  if (skipped) {
    return result(command, "skipped", "Skipped by operator. A skip is not a pass.", null, "");
  }
  try {
    await access(command.cwd, constants.F_OK);
  } catch {
    return result(command, "not_configured", `Working directory does not exist: ${command.cwd}`, null, "");
  }
  const binary = command.argv[0] ?? "";
  if (!(await commandExists(binary))) {
    return result(command, "not_executed", `${binary} is not on PATH.`, null, "");
  }
  const timeout = Math.max(1, Math.min(command.timeoutSeconds, 1800)) * 1000;
  try {
    const completed = await execa(binary, command.argv.slice(1), {
      cwd: command.cwd,
      timeout,
      reject: false,
      stdin: "ignore",
      windowsHide: true,
    });
    const output = tail(`${completed.stdout}${completed.stderr ? `\n${completed.stderr}` : ""}`);
    if (completed.timedOut) {
      return result(command, "failed", `Timed out after ${command.timeoutSeconds}s.`, 124, output);
    }
    if (completed.exitCode === 0) {
      return result(command, "passed", "Exited 0.", 0, output);
    }
    return result(command, "failed", `Exited ${completed.exitCode ?? "unknown"}.`, completed.exitCode ?? null, output);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The command did not start.";
    return result(command, "not_executed", message, null, "");
  }
}

function result(
  command: Runnable,
  status: CheckResult["status"],
  summary: string,
  exitCode: number | null,
  output: string,
): CheckResult {
  return {
    id: command.id,
    status,
    summary,
    command: command.argv,
    cwd: command.cwd,
    exitCode,
    output,
    required: command.required,
    kind: command.kind,
  };
}

async function commandExists(binary: string): Promise<boolean> {
  if (binary.includes("/") || binary.includes("\\")) {
    try {
      await access(binary, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }
  for (const directory of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!directory) {
      continue;
    }
    try {
      await access(path.join(directory, binary), constants.X_OK);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}
