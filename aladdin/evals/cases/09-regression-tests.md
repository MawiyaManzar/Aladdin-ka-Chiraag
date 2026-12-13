---
id: 09-regression-tests
title: Add regression tests
risk: low
skills: testing, security-review
---

## Objective

Add regression tests for two rules that already exist: a guest claim stores no body-supplied donor id, and a campaign total does not change when an admin types a raised amount.

## Existing behavior

Both rules are implemented and covered in part by `frontend/tests/security-phase4-donation-integrity.test.mjs` and `.cursor/rules/security-guardrails.mdc`.

## Expected behavior

Each rule has an assertion that fails if the rule is removed. No production behavior changes.

## Acceptance criteria

- The new tests fail if the corresponding check is commented out.
- The tests use the existing test harness.
- No production file changes except a test helper if one is required to reach the behavior.

## Likely files

- frontend/tests/security-phase4-donation-integrity.test.mjs

## Security

The tests must not weaken RLS or open a route to make the assertion easy.

## Testing strategy

Run profile `security`.
