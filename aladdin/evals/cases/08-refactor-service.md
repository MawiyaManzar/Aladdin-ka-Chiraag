---
id: 08-refactor-service
title: Refactor an existing service
risk: medium
skills: repo-understanding, backend-engineering, testing
---

## Objective

Split a long donation claim function into helpers inside the same module without changing request or response behavior.

## Existing behavior

Claim creation, guest handling, and status assignment live in the claim route and its service. Callers depend on the current status values and error codes.

## Expected behavior

The external behavior is unchanged: same statuses, same validation errors, same tenant checks. Helpers stay in the existing module. No new package.

## Acceptance criteria

- Existing claim tests pass without edited expectations, unless a test was coupled to a private function name.
- The route file is smaller and the helpers have names taken from the current steps.
- No API field is added or removed.

## Likely files

- frontend/src/app/api/v1/donations/claim/route.ts
- The donation service the route already imports.

## Security

Auth and guest-claim rules stay on the same lines of policy. Profile `security` must pass.

## Testing strategy

Run profile `security` before and after the move. A new failure is a behavior change, not a reason to edit the assertion.
