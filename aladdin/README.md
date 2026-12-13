# Aladdin

Aladdin is the engineering loop for Antigravity. You give it an outcome. Spec writes the behavior and asks when a fact is missing. Planner breaks that into at most three phases. Implementer edits the listed files and ticks a shared scratchpad. Reviewer checks the user stories against the checks that actually ran. Catalog keeps `docs/FEATURE_CATALOG.md` aligned with the code.

The TypeScript package does not call a model. It stores the task, runs the commands you configured, and refuses to treat a skipped check as a pass.

The audit of the previous instructions is `AUDIT.md`. Antigravity setup is `ANTIGRAVITY.md`.

## Install

Requirements: Node.js 22 or newer, and pnpm. The frontend app is not part of this package and still uses npm.

```bash
cd aladdin
pnpm install
pnpm test
pnpm exec tsc -p tsconfig.json
```

`pnpm-workspace.yaml` allows the esbuild install script. Other dependency scripts stay blocked.

## Commands

Run these from `aladdin/` with `pnpm aladdin ...`, or from the repository root with `pnpm --dir aladdin aladdin ...`.

| Command | What it does |
| --- | --- |
| `init --objective "..."` | Creates the task, copies Spec, Plan, Scratchpad, and Review, and snapshots git. |
| `init --small` | Same, for one obvious file that does not touch schema, auth, or money. |
| `spec --task <id>` | Accepts `Spec.md`, or stops on an open question. |
| `plan --task <id>` | Accepts a plan of at most three phases and refreshes the scratchpad checklist. |
| `preflight --task <id>` | Checks the state directory, the risk gate, the default profile, and the git baseline. |
| `verify --task <id> --profile <name>` | Runs that profile. `--skip <id>` records a skip, which is not a pass. |
| `recover --task <id> --check <id> --note "..."` | Stores the cause. It does not by itself spend a correction. |
| `tick --task <id> --step "..."` | Marks one scratchpad step done. |
| `review --task <id>` | Compares the review, the stories, the verification record, and the diff. |
| `report --task <id>` | Writes the completion report from the state file. |
| `status --task <id>` | Prints the phase so a new session can continue. |
| `approve --task <id> --confirm HIGH` | Records a person's approval. The agent does not run this. |
| `skills` | Lists the skills on disk. |
| `discover` | Lists safe commands detected from the project. Does not run them. |
| `eval` | Checks the ten benchmark cases and writes `evals/BENCHMARK_REPORT.md`. |

`pnpm aladdin --help` prints the same list. A missing task id, a fourth phase, or a shell command in the verification config fails with an explicit message.

## Layout

```
aladdin/
  AGENTS.md                 portable constitution
  AUDIT.md
  ANTIGRAVITY.md
  SKILLS.md
  harness.config.json
  policies/                 risk, protected paths, verification commands
  templates/                Spec, Plan, Scratchpad, Review
  .agents/skills            ten procedures, loaded when relevant
  .agents/agents            Spec, Planner, Implementer, Reviewer, Catalog
  .agents/rules
  src/                      task state, skills, policy, verify, git, recovery, report
  evals/cases               ten scenarios
  tests/
```

Generated task files live in the gitignored `.aladdin/` directory at the repository root.

The repository root `.agents/*.json` files point Antigravity at `aladdin/.agents`, because Antigravity does not scan nested skill folders on its own.

## Verification

Commands come from `policies/verification.json`. This repository's `default` profile runs `npm test` in `frontend/`. `security` runs the auth and donation tests. `ui` runs Playwright and is not part of `default`. `discovered` is the safe catalog: a package `test` or `typecheck` script, pytest, `go test`, or `cargo test`, chosen from the files that exist. The runner uses `execa` with an argument list, a working directory inside the repo, a timeout, and captured output. It does not start a shell, and it does not read commands out of a task file.

A required check ends as `passed`, `failed`, `skipped`, `not_configured`, or `not_executed`. The report can say complete only when every required check is `passed`, the review matches that record, and no step is pending.

The first failing verify captures the output. Three later failures of that same check block the task and write `.aladdin/reports/<id>-blocked.md`. Two replans are allowed after the first plan. Passing a check clears its correction count.

## Git and protected paths

`init` fingerprints the dirty files it finds and does not require a clean tree. Later reviews separate those files from files the task changed. Aladdin will not reset, clean, commit, or push. Secret paths such as `.env` fail review unless a person has approved high-risk work, and the file contents are not copied into the state. Auth and migration paths raise the task to at least medium and require a passing test.

## Tests

```bash
pnpm test
pnpm aladdin eval
```

The Vitest suite covers a passing command, a failing command, a skip, a missing program, a timeout, discovery across Go, Python, Rust, and pnpm, shell-argv rejection, retry limits, protected paths, preservation of a user edit, state reload, and a completion report that matches the recorded results. Git tests use a temporary repository.

## Known limitations

- Aladdin does not implement the ten benchmark features. The cases are scenarios for a later Antigravity session. `eval` checks that the case files are complete.
- The default profile's `npm test` is the frontend suite. It is configured, and the toolkit tests do not run it.
- Discovery only recognizes the fixed catalog above. A project with a different test command needs an explicit argv in `verification.json`.
- High-risk approval is a command a person runs. The process cannot tell who typed it.
- Custom agents do not set a tool list or an execution policy, so IDE prompts stay in force. Antigravity can still ask before a command.
- The global constitution is not installed automatically.
- `docs/FEATURE_CATALOG.md` was seeded from the docs and route list on 2026-12-06. The catalog agent is supposed to correct it when a feature changes. The Razorpay versus direct-UPI disagreement is unresolved on purpose.
- Task state is local JSON. It is not a multi-user queue.
- Aladdin will not commit, open a pull request, or deploy.
