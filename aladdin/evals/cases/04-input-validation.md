---
id: 04-input-validation
title: Implement input validation
risk: medium
skills: backend-engineering, security-review, testing
---

## Objective

Reject a donation claim whose amount is missing, not a positive number of rupees, or larger than the existing maximum.

## Existing behavior

Claims are posted to `frontend/src/app/api/v1/donations/claim/route.ts`. Amount handling must already exist; follow it rather than inventing a new unit.

## Expected behavior

A malformed amount returns the same error style as other rejected claim fields. A valid amount still creates a pending claim. The handler ignores a caller-supplied status and `donorUserId`.

## Acceptance criteria

- Tests cover a missing amount, a zero amount, and a valid amount.
- The guest path still does not store a body-supplied donor id.
- No new validation library is added if the route already validates with the project helper.

## Likely files

- frontend/src/app/api/v1/donations/claim/route.ts
- frontend/tests/

## Security

Profile `security`. Do not trust client role headers.

## Testing strategy

Add cases to the donation integrity tests and run profile `security`.
