import { createHash } from "node:crypto";
import { lstat, readFile, readlink } from "node:fs/promises";
import path from "node:path";
import { execa } from "execa";

import { assertInside } from "../config.js";
import { AladdinError } from "../errors.js";
import type { GitBaseline } from "../types.js";

const READONLY = new Set(["status", "rev-parse", "diff", "ls-files"]);

export interface GitOutput {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

/** Run a read-only git command. Reset, clean, commit, and push are refused. */
export async function runGit(repoRoot: string, args: readonly string[]): Promise<GitOutput> {
  const subcommand = args[0];
  if (!subcommand || !READONLY.has(subcommand)) {
    throw new AladdinError(
      `Refusing git ${subcommand ?? "(none)"}. Aladdin only reads the repository. It does not reset, clean, commit, or push.`,
    );
  }
  try {
    const result = await execa("git", [...args], {
      cwd: repoRoot,
      timeout: 30_000,
      reject: false,
      stdin: "ignore",
      windowsHide: true,
    });
    return {
      exitCode: result.exitCode ?? null,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "git failed to start";
    return { exitCode: null, stdout: "", stderr: message };
  }
}

export async function captureBaseline(repoRoot: string): Promise<GitBaseline> {
  const probe = await runGit(repoRoot, ["rev-parse", "--is-inside-work-tree"]);
  const capturedAt = new Date().toISOString();
  if (probe.exitCode !== 0 || probe.stdout.trim() !== "true") {
    return {
      available: false,
      reason: (probe.stderr || probe.stdout || "Not a git repository.").trim(),
      head: null,
      paths: {},
      capturedAt,
    };
  }
  const head = await runGit(repoRoot, ["rev-parse", "HEAD"]);
  const status = await runGit(repoRoot, [
    "status",
    "--porcelain=v1",
    "-uall",
    "--untracked-files=all",
  ]);
  const paths: GitBaseline["paths"] = {};
  if (status.exitCode === 0) {
    for (const [rel, code] of parsePorcelain(status.stdout)) {
      const full = path.resolve(repoRoot, rel);
      try {
        assertInside(repoRoot, full, rel);
      } catch {
        continue;
      }
      paths[rel] = { status: code, fingerprint: await fingerprint(repoRoot, rel) };
    }
  }
  return {
    available: true,
    reason: "",
    head: head.exitCode === 0 ? head.stdout.trim() : null,
    paths,
    capturedAt,
  };
}

export function parsePorcelain(text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const line of text.split("\n")) {
    if (line.length < 4) {
      continue;
    }
    const code = line.slice(0, 2);
    let raw = line.slice(3);
    if (raw.includes(" -> ")) {
      raw = raw.split(" -> ").at(-1) ?? raw;
    }
    let file = raw.trim();
    if (file.length >= 2 && file.startsWith('"') && file.endsWith('"')) {
      file = file.slice(1, -1).replace(/\\"/g, '"');
    }
    if (file) {
      found.set(file, code);
    }
  }
  return found;
}

export async function fingerprint(repoRoot: string, rel: string): Promise<string> {
  const full = path.resolve(repoRoot, rel);
  try {
    assertInside(repoRoot, full, rel);
  } catch {
    return "outside";
  }
  let info;
  try {
    info = await lstat(full);
  } catch {
    return "missing";
  }
  if (info.isSymbolicLink()) {
    const target = await readlink(full);
    const resolved = path.resolve(path.dirname(full), target);
    try {
      assertInside(repoRoot, resolved, rel);
    } catch {
      return "symlink-outside";
    }
  }
  if (!info.isFile() && !info.isSymbolicLink()) {
    return "not-a-file";
  }
  if (info.size > 5_000_000) {
    return `large:${info.size}`;
  }
  const bytes = await readFile(full);
  return createHash("sha256").update(bytes).digest("hex");
}
