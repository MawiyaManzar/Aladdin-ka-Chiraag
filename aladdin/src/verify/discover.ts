import { access, constants } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { type CommandSpec, type Config, assertArgv } from "../config.js";

export interface DiscoveredCommand extends CommandSpec {
  source: "discovered";
}

/** Safe catalog only. Script bodies are never read and never executed. */
export async function discoverCommands(config: Config): Promise<DiscoveredCommand[]> {
  const found: DiscoveredCommand[] = [];
  for (const root of config.discoveryRoots) {
    const rel = path.relative(config.repoRoot, root) || ".";
    found.push(...(await discoverRoot(root, rel)));
  }
  return found;
}

async function discoverRoot(root: string, cwd: string): Promise<DiscoveredCommand[]> {
  const found: DiscoveredCommand[] = [];
  if (await exists(path.join(root, "package.json"))) {
    const runner = await nodeRunner(root);
    const scripts = await packageScripts(root);
    if (scripts.test) {
      found.push(command(`discovered-${cwd}-test`, "test", cwd, [runner, "test"]));
    }
    if (scripts.typecheck) {
      found.push(command(`discovered-${cwd}-typecheck`, "typecheck", cwd, [runner, "run", "typecheck"]));
    }
  }
  if (
    (await exists(path.join(root, "pyproject.toml"))) ||
    (await exists(path.join(root, "pytest.ini"))) ||
    (await exists(path.join(root, "setup.cfg")))
  ) {
    found.push(command(`discovered-${cwd}-pytest`, "test", cwd, ["python3", "-m", "pytest"]));
  }
  if (await exists(path.join(root, "go.mod"))) {
    found.push(command(`discovered-${cwd}-go`, "test", cwd, ["go", "test", "./..."]));
  }
  if (await exists(path.join(root, "Cargo.toml"))) {
    found.push(command(`discovered-${cwd}-cargo`, "test", cwd, ["cargo", "test"]));
  }
  for (const item of found) {
    assertArgv(item.argv);
  }
  return found;
}

function command(id: string, kind: DiscoveredCommand["kind"], cwd: string, argv: string[]): DiscoveredCommand {
  return {
    id: id.replace(/[^A-Za-z0-9._-]+/g, "-"),
    kind,
    cwd,
    argv,
    required: true,
    source: "discovered",
  };
}

async function packageScripts(root: string): Promise<Record<string, string>> {
  try {
    const parsed = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")) as {
      scripts?: Record<string, unknown>;
    };
    const scripts: Record<string, string> = {};
    for (const [name, value] of Object.entries(parsed.scripts ?? {})) {
      if (typeof value === "string" && value.trim()) {
        scripts[name] = value;
      }
    }
    return scripts;
  } catch {
    return {};
  }
}

async function nodeRunner(root: string): Promise<"pnpm" | "yarn" | "npm"> {
  if (await exists(path.join(root, "pnpm-lock.yaml"))) {
    return "pnpm";
  }
  if (await exists(path.join(root, "yarn.lock"))) {
    return "yarn";
  }
  return "npm";
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}
