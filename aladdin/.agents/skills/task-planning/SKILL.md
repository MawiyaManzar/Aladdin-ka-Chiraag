---
name: task-planning
description: Turns an accepted spec into a plan of at most three phases with files, verification, and validation. Use after the spec is accepted. Do not use it to edit application code or to open a fourth phase.
---

# Task planning

## Required context

- An accepted `Spec.md` (`pnpm aladdin spec --task <id>` exited 0), or a small task whose outcome is already obvious.
- `aladdin/SKILLS.md`.
- The file list from repo-understanding.

## Procedure

1. Read `aladdin/SKILLS.md` and write the skill names this task will follow under Plan `## Skills`. Completion: each name is a skill that exists on disk.
2. Set `## Risk` to low, medium, or high using `aladdin/policies/autonomy.json`. Completion: the section contains one of those words, and high-risk work is not described as low.
3. Write at most three `## Phase N` sections. Each phase has Goal, Files, Verification, Validation, and Done when. Completion: `pnpm aladdin plan --task <id>` exits 0 and the Scratchpad checklist appears between the step markers.
4. Put only files this phase will edit under Files. Completion: every path is a real source path you have opened, or a new file next to the module that owns the behavior.
5. Point Verification at a profile in `aladdin/policies/verification.json`, or at `discovered` when this repository has no explicit profile. Completion: the profile name exists.

## Implementation guidelines

A small task is one existing file, an obvious outcome, and no schema, auth, or money change. Use `init --small` and one phase. Everything else stays on the spec.

## Failure modes

- Four or more phases. Merge them.
- A file list copied from a guess.
- Verification left as "test it" with no profile.
- Replanning past the limit. `plan --replan` blocks at the configured maximum.

## Verification

`pnpm aladdin plan --task <id>` prints `plan accepted`.

## Done

The scratchpad lists every Done when step, and the plan names the files, the risk, and the check for each phase.
