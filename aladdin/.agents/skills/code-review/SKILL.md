---
name: code-review
description: Reviews a change against the plan, the user stories, and the recorded verification results. Use after implementation, before the completion report. Do not use it to add behavior while reviewing.
---

# Code review

## Required context

- `Spec.md`, `Plan.md`, and `Review.md` for the task.
- `pnpm aladdin status --task <id>`.
- The diff since the task baseline.

## Procedure

1. Read each user story and write `### US-n` in `Review.md` with `Result: pass`, `Result: fail`, or `Result: blocked`. Completion: every story in the spec has a Result line.
2. For a pass, add `Evidence:` naming what you observed and the verify command status. Completion: the evidence line is a specific observation, not the word "works".
3. Compare the files you changed with the plan's file list. Completion: extra paths are listed under `## Unexpected files`.
4. Run `pnpm aladdin review --task <id>`. Completion: the command exits 0, or its problem list is copied into `## Defects`.
5. Fix defects as the implementer, then return here. Completion: review exits 0, or the defect needs a person and the task stays incomplete.

## Implementation guidelines

A story marked pass while verify is skipped, failed, or missing is an inconsistent review. The command rejects it.

## Failure modes

- Marking a story pass because the code looks right.
- Editing the product during the review pass instead of recording the defect.
- Ignoring a pre-existing dirty file and resetting it.

## Verification

`aladdin review` exited 0.

## Done

Every story has a result and evidence, defects are empty or recorded, and the review command is consistent with verify.
