---
name: testing
description: Adds or runs the repository's checks for the behavior a phase claims. Use when a phase needs a regression test or when verify has not been run. Do not use it to weaken an assertion or to treat a skip as a pass.
---

# Testing

## Required context

- The phase's Done when line and the user story it validates.
- The test layout the neighboring tests already use.
- `aladdin/policies/verification.json`.

## Procedure

1. Find the test file that covers the module you changed. Completion: you name that file, or you name the new test file beside it.
2. Add an assertion for the story's behavior, including one rejected input when the phase validates input. Completion: the assertion fails if the new behavior is removed.
3. Run the profile the plan names: `pnpm aladdin verify --task <id> --profile <profile>`. Completion: the command has finished and its status line is copied from the output.
4. If the profile is `discovered` and the result is `not_configured`, say so in the scratchpad and do not invent a pass. Completion: the report will show `not_configured`.
5. Re-run the whole profile after a fix, not only the single case, before review. Completion: the latest verify result is the one review will read.

## Implementation guidelines

Use the test runner the existing file uses. A new runner is a dependency change and belongs in the plan as medium risk.

## Failure modes

- Deleting or commenting out a failing assertion.
- Calling a skipped, missing, or unrun check a pass.
- Running a command that is not in the profile or the safe discovery catalog.

## Verification

The latest verify result for every required check is `passed`.

## Done

A regression assertion covers the story, and the latest required verification status is `passed`.
