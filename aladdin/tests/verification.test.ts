import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { argvProblem, loadConfig } from "../src/config.js";
import { AladdinError } from "../src/errors.js";
import { globMatch } from "../src/policy/match.js";
import { requiredStatus } from "../src/types.js";
import { discoverCommands } from "../src/verify/discover.js";
import { runProfile } from "../src/verify/runner.js";
import { makeFixture } from "./helpers.js";

describe("verification", () => {
  it("records a passing command as passed", async () => {
    const fixture = await makeFixture();
    try {
      const results = await runProfile(fixture.config, "default");
      expect(results[0]?.status).toBe("passed");
      expect(results[0]?.exitCode).toBe(0);
      expect(requiredStatus(results)).toBe("passed");
    } finally {
      await fixture.cleanup();
    }
  });

  it("records a non-zero exit as failed and keeps the output", async () => {
    const fixture = await makeFixture();
    try {
      const results = await runProfile(fixture.config, "fail");
      expect(results[0]?.status).toBe("failed");
      expect(results[0]?.exitCode).toBe(2);
      expect(requiredStatus(results)).toBe("failed");
    } finally {
      await fixture.cleanup();
    }
  });

  it("records an explicit skip and does not treat it as a pass", async () => {
    const fixture = await makeFixture();
    try {
      const results = await runProfile(fixture.config, "default", ["unit"]);
      expect(results[0]?.status).toBe("skipped");
      expect(requiredStatus(results)).toBe("skipped");
      expect(requiredStatus(results)).not.toBe("passed");
    } finally {
      await fixture.cleanup();
    }
  });

  it("records a missing program as not_executed", async () => {
    const fixture = await makeFixture();
    const previous = process.env.PATH;
    process.env.PATH = path.delimiter;
    try {
      const results = await runProfile(fixture.config, "default");
      expect(results[0]?.status).toBe("not_executed");
      expect(requiredStatus(results)).toBe("not_executed");
    } finally {
      process.env.PATH = previous;
      await fixture.cleanup();
    }
  });

  it("records a timeout as failed", async () => {
    const fixture = await makeFixture();
    try {
      const results = await runProfile(fixture.config, "slow");
      expect(results[0]?.status).toBe("failed");
      expect(results[0]?.summary).toMatch(/Timed out/);
    } finally {
      await fixture.cleanup();
    }
  });

  it("reports not_configured when discovery finds nothing", async () => {
    const fixture = await makeFixture();
    try {
      const results = await runProfile(fixture.config, "discovered");
      expect(results[0]?.status).toBe("not_configured");
      expect(requiredStatus(results)).toBe("not_configured");
    } finally {
      await fixture.cleanup();
    }
  });

  it("discovers go, cargo, pytest, and npm without assuming the repo is Node", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(path.join(fixture.repo, "go.mod"), "module example.com/demo\n\ngo 1.22\n", "utf8");
      let found = await discoverCommands(fixture.config);
      expect(found.map((item) => item.argv[0])).toEqual(["go"]);

      await writeFile(path.join(fixture.repo, "package.json"), JSON.stringify({ scripts: { lint: "echo no" } }), "utf8");
      found = await discoverCommands(fixture.config);
      expect(found.some((item) => item.argv[0] === "npm")).toBe(false);

      await writeFile(
        path.join(fixture.repo, "package.json"),
        JSON.stringify({ scripts: { test: "vitest run", typecheck: "tsc --noEmit" } }),
        "utf8",
      );
      await writeFile(path.join(fixture.repo, "pnpm-lock.yaml"), "lockfileVersion: 9\n", "utf8");
      found = await discoverCommands(fixture.config);
      expect(found.some((item) => item.argv.join(" ") === "pnpm test")).toBe(true);
      expect(found.some((item) => item.argv.join(" ") === "pnpm run typecheck")).toBe(true);

      await writeFile(path.join(fixture.repo, "pytest.ini"), "[pytest]\n", "utf8");
      await writeFile(path.join(fixture.repo, "Cargo.toml"), "[package]\nname = \"demo\"\nversion = \"0.1.0\"\n", "utf8");
      found = await discoverCommands(fixture.config);
      const programs = found.map((item) => item.argv[0]);
      expect(programs).toContain("go");
      expect(programs).toContain("python3");
      expect(programs).toContain("cargo");
      expect(programs).toContain("pnpm");
    } finally {
      await fixture.cleanup();
    }
  });

  it("rejects shell syntax in configured commands", () => {
    expect(argvProblem(["bash", "-c", "rm -rf /"])).toMatch(/Refusing/);
    expect(argvProblem(["npm", "test && rm -rf /"])).toMatch(/shell syntax/);
  });

  it("refuses a config that tries to run a shell", async () => {
    const fixture = await makeFixture();
    try {
      const file = path.join(fixture.repo, "aladdin", "policies", "verification.json");
      const parsed = JSON.parse(await import("node:fs/promises").then((fs) => fs.readFile(file, "utf8"))) as {
        commands: { argv: string[] }[];
      };
      parsed.commands[0]!.argv = ["bash", "-c", "echo hi"];
      const { writeFile: write } = await import("node:fs/promises");
      await write(file, JSON.stringify(parsed), "utf8");
      await expect(loadConfig(fixture.configPath)).rejects.toBeInstanceOf(AladdinError);
    } finally {
      await fixture.cleanup();
    }
  });
});

describe("protected path globs", () => {
  it("matches env files and auth paths", () => {
    expect(globMatch(".env", ".env")).toBe(true);
    expect(globMatch("frontend/.env.local", "**/.env.*")).toBe(true);
    expect(globMatch("frontend/.env.local", ".env")).toBe(false);
    expect(globMatch("src/auth/session.ts", "src/auth/**")).toBe(true);
    expect(globMatch("src/campaigns.ts", "src/auth/**")).toBe(false);
    expect(globMatch("frontend/src/proxy.ts", "frontend/src/proxy.ts")).toBe(true);
  });
});
