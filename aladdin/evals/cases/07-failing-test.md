---
id: 07-failing-test
title: Diagnose a failing test
risk: low
skills: debugging, testing
---

## Objective

Diagnose a test that fails because a claim status comparison expects the legacy word `confirmed` where the product now uses `verified`.

## Existing behavior

`GLOSSARY.md` says a legacy record marked confirmed is a verified claim, and new code should not treat `confirmed` as its own status.

## Expected behavior

The agent reads the assertion, finds the status the code actually writes, and fixes the production code or the test according to the glossary. The test is not deleted.

## Acceptance criteria

- `recover` records the cause before the edit.
- The correction is the status mismatch, not a skipped test.
- The full profile passes after the fix.
- If three corrections fail, the task blocks with a diagnostic report.

## Likely files

- The test named in the failure output.
- The donation status helper.

## Security

Do not mark a claim verified to satisfy the test. Verification still requires the existing check.

## Testing strategy

Re-run the failing test, then profile `default`.
