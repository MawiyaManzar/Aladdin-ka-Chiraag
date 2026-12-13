---
name: repo-understanding
description: Maps the existing behavior, owning files, and conventions a change must extend. Use before planning any non-trivial change. Do not use it to invent a framework or to skip the feature catalog.
---

# Repo understanding

## Required context

- The task objective.
- The repository `AGENTS.md`.
- `docs/FEATURE_CATALOG.md` when the repository has one.

## Procedure

1. Write one sentence for the behavior that exists today. Completion: the sentence names the current result, or says the behavior is absent and names the files you checked.
2. Search the source, not generated folders (`.next`, `node_modules`, `dist`, `.aladdin`), for the modules that own that behavior. Completion: a file list where each file has a responsibility.
3. Read those files until you can name the validation, auth, and data-access pattern they already use. Completion: those conventions are written under Scratchpad `## Decisions`.
4. When a task id exists, run `pnpm aladdin preflight --task <id>` from the repository root. Completion: the status lines are in the scratchpad. A dirty tree is recorded and left as it is.
5. Stop when the plan can name the files to extend.

## Implementation guidelines

Extend the module that already owns the behavior. A new package is a spec decision, and only when that module cannot hold the change.

## Failure modes

- Treating generated output as the design.
- Guessing an endpoint, column, or role that is not in the code or the catalog.
- Cleaning the worktree.

## Verification

Preflight has run, or the scratchpad says no task id exists yet.

## Done

You can name the existing behavior, the files that own it, and the conventions the change has to follow.
