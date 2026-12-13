import { execa } from "execa";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { loadConfig, type Config } from "../src/config.js";

const gitAuthor = ["-c", "user.email=aladdin@example.com", "-c", "user.name=Aladdin Test"] as const;

export interface Fixture {
  repo: string;
  configPath: string;
  config: Config;
  cleanup: () => Promise<void>;
}

export async function makeFixture(): Promise<Fixture> {
  const repo = await mkdtemp(path.join(tmpdir(), "aladdin-"));
  await writeFile(path.join(repo, "README.md"), "fixture\n", "utf8");
  await writeFile(path.join(repo, ".gitignore"), ".aladdin/\n", "utf8");
  const aladdin = path.join(repo, "aladdin");
  await mkdir(path.join(aladdin, "policies"), { recursive: true });
  await mkdir(path.join(aladdin, "templates"), { recursive: true });
  await writeFile(path.join(aladdin, "harness.config.json"), harnessJson(), "utf8");
  await writeFile(
    path.join(aladdin, "policies", "autonomy.json"),
    JSON.stringify({
      correctionAttemptsPerFailure: 3,
      replanAttempts: 2,
      levels: {
        low: { proceed: true, testsRequired: true, approvalRequired: false },
        medium: { proceed: true, testsRequired: true, approvalRequired: false },
        high: { proceed: false, testsRequired: true, approvalRequired: true },
      },
      highRiskOperations: ["force push"],
    }),
    "utf8",
  );
  await writeFile(
    path.join(aladdin, "policies", "protected-paths.json"),
    JSON.stringify({
      deny: [".data/**", "**/.env", "**/.env.*"],
      secrets: [".env", "**/.env", "**/.env.*"],
      escalate: ["src/auth/**"],
    }),
    "utf8",
  );
  await writeFile(path.join(aladdin, "policies", "verification.json"), verificationJson(), "utf8");
  await writeFile(path.join(aladdin, "templates", "Spec.md"), "# Spec\n\n## Objective\n\nReplace me.\n", "utf8");
  await writeFile(path.join(aladdin, "templates", "Plan.md"), "# Plan\n", "utf8");
  await writeFile(
    path.join(aladdin, "templates", "Scratchpad.md"),
    "# Scratchpad\n\n## Notes\n\nkeep me\n\n<!-- aladdin:steps:start -->\n- [ ] (planner has not listed steps yet)\n<!-- aladdin:steps:end -->\n",
    "utf8",
  );
  await writeFile(path.join(aladdin, "templates", "Review.md"), "# Review\n\n## Defects\n\n- None.\n", "utf8");
  await execa("git", ["init", "-b", "main"], { cwd: repo });
  await execa("git", [...gitAuthor, "add", "README.md", ".gitignore"], { cwd: repo });
  await execa("git", [...gitAuthor, "commit", "-m", "init"], { cwd: repo });
  const configPath = path.join(aladdin, "harness.config.json");
  const config = await loadConfig(configPath);
  return {
    repo,
    configPath,
    config,
    cleanup: () => rm(repo, { recursive: true, force: true }),
  };
}

export const validSpec = `# Spec

## Objective

Donors can filter the campaign list by city.

## User stories

### US-1

As a donor, I want to filter campaigns by city, so that I can find a nearby institution.

## Behavior

The campaign list accepts a city and shows matching campaigns. Other filters stay as they are.

## Recommended architecture

Extend the existing campaigns list and its current API handler. Do not add a new service.

## Open questions

None.

## Out of scope

Donation claims.
`;

export const blockedSpec = validSpec.replace("None.", "- [ ] Which field stores the city?");

export const validPlan = `# Plan

## Objective

Donors can filter the campaign list by city.

## Risk

low

## Skills

- backend-engineering
- testing

## Phase 1: Filter

### Goal

The list accepts a city.

### Files

- src/campaigns.ts

### Verification

- profile: default

### Validation

- story: US-1

### Done when

- The list returns campaigns for the requested city.
`;

export function fourPhasePlan(): string {
  return `${validPlan}
## Phase 2: Two

### Goal

Second

### Files

- src/a.ts

### Verification

- profile: default

### Validation

- story: US-1

### Done when

- Second holds.

## Phase 3: Three

### Goal

Third

### Files

- src/b.ts

### Verification

- profile: default

### Validation

- story: US-1

### Done when

- Third holds.

## Phase 4: Four

### Goal

Fourth

### Files

- src/c.ts

### Verification

- profile: default

### Validation

- story: US-1

### Done when

- Fourth holds.
`;
}

export const passingReview = `# Review

## Story results

### US-1

Result: pass

Evidence: node -e process.exit(0) exited 0 and the list filtered by city.

## Defects

- None.
`;

export async function readRepoFile(repo: string, rel: string): Promise<string> {
  return readFile(path.join(repo, rel), "utf8");
}

function harnessJson(): string {
  return JSON.stringify({
    version: 1,
    repoRoot: "..",
    stateDir: ".aladdin",
    templatesDir: "templates",
    discoveryRoots: ["."],
    policies: {
      autonomy: "policies/autonomy.json",
      protectedPaths: "policies/protected-paths.json",
      verification: "policies/verification.json",
    },
  });
}

function verificationJson(): string {
  return JSON.stringify({
    timeoutSeconds: 5,
    profiles: {
      default: ["unit"],
      fail: ["bad"],
      slow: ["slow"],
      discovered: ["$discovered"],
    },
    commands: [
      {
        id: "unit",
        kind: "test",
        cwd: ".",
        argv: ["node", "-e", "process.exit(0)"],
        required: true,
      },
      {
        id: "bad",
        kind: "test",
        cwd: ".",
        argv: ["node", "-e", "process.exit(2)"],
        required: true,
      },
      {
        id: "slow",
        kind: "test",
        cwd: ".",
        argv: ["node", "-e", "setTimeout(function(){}, 5000)"],
        required: true,
        timeoutSeconds: 1,
      },
    ],
  });
}
