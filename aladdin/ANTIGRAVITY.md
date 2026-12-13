# Antigravity setup

Aladdin uses Antigravity's own discovery. It does not install a second agent runner.

## 1. Install the toolkit

From the repository root:

```bash
cd aladdin
pnpm install
pnpm test
```

Node.js 22 or newer is required. pnpm is the package manager for this toolkit only. The CharityAtEase frontend still uses npm. Python is not required.

Confirm the command:

```bash
pnpm aladdin --help
pnpm aladdin skills
pnpm aladdin discover
```

`discover` prints commands it would run. It does not run them.

## 2. Open the repository root

Open `CharityAtEase`, not `frontend/`, as the workspace. Antigravity then reads:

- `AGENTS.md` at the repository root.
- `.agents/skills.json`, `.agents/rules.json`, and `.agents/agents.json`, which point at `aladdin/.agents/`.

If the workspace is only `frontend/`, Antigravity still walks up to the git root and loads the same files, as long as the root contains them.

Check Customizations. You should see the skills `repo-understanding` through `documentation`, the rules for the loop, git, verification, and CharityAtEase, and the agents Spec, Planner, Implementer, Reviewer, and Catalog.

## 3. Optional global constitution

`aladdin/AGENTS.md` has no CharityAtEase-specific rules. Copy it to `~/.gemini/AGENTS.md` only if you want that constitution in every project. Do not overwrite an existing global file you still use. Aladdin does not copy it for you.

## 4. Run a task

In Antigravity, ask for the outcome in plain language. The root instructions tell the session to follow Spec, Planner, Implementer, and Reviewer. You can also start a session as one of those agents from the agent picker.

The session should create a task:

```bash
pnpm aladdin init --objective "Donors can filter campaigns by city"
```

Then it fills `Spec.md`, runs `pnpm aladdin spec`, fills `Plan.md`, runs `pnpm aladdin plan`, and edits. You should be asked a question only when the spec's Open questions list is still unchecked, or when the plan is high risk.

High-risk approval is a command you run:

```bash
pnpm aladdin approve --task <id> --confirm HIGH
```

The agent is instructed not to run that command itself. IDE permission prompts stay on. The agent files do not set a tool allowlist or an execution policy, because a wrong tool name can hang a subagent and because those settings must not bypass the IDE.

## 5. After a reset

```bash
pnpm aladdin status --task <id>
```

Read the scratchpad path it prints and continue from `phase`.

## 6. If a customization does not appear

- The workspace must be this repository or a folder inside it.
- Skill folders sit directly under `aladdin/.agents/skills/<name>/SKILL.md`.
- Rule files sit directly under `aladdin/.agents/rules/*.md` and start with `trigger`.
- Agent files sit directly under `aladdin/.agents/agents/*.md` and include `name` and `description`.
- The root manifests use paths relative to the repository root.
