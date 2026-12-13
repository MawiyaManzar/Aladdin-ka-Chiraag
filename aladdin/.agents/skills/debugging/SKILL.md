---
name: debugging
description: Finds the cause of a failing check from its output and the code that produced it. Use when verify fails or a test reproduces a bug. Do not use it to delete a test, skip a check, or start a second implementation.
---

# Debugging

## Required context

- The failing command's output from the latest `verify`.
- The files the stack or assertion names.
- The task's Scratchpad `## Failures` section.

## Procedure

1. Read the verify output and write the failing check id in `## Failures`. Completion: the note quotes the assertion or error line.
2. Open the file and line the output names. Completion: you can say what the code does on the failing input.
3. Name one cause that explains that output. Completion: `pnpm aladdin recover --task <id> --check <id> --note "..."` records the cause and the change you will make.
4. Change only the code that produces the failure. Completion: the diff is limited to that cause.
5. Run the same profile again. Completion: verify prints a new status for that check. If the check is still failing, go back to step 2 until the correction limit blocks the task.

## Implementation guidelines

A passing check clears that check's correction count. A different failure starts its own count. The limit is three corrections after the first captured failure.

## Failure modes

- Editing the test so the assertion matches the bug.
- Marking the check skipped to move on.
- Guessing a second cause before the first note is recorded.

## Verification

The same profile has been run again after the change.

## Done

The failing check passes, or the task is blocked with a diagnostic report and a recorded cause.
