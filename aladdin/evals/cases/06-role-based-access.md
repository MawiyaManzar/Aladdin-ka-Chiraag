---
id: 06-role-based-access
title: Implement role-based access control
risk: medium
skills: security-review, backend-engineering, testing
---

## Objective

Keep institution administrators from editing UPI and bank details, and keep that edit on the platform-admin path that already exists.

## Existing behavior

`requireOrgAdmin` scopes an institution admin to their organization. Only a platform admin may edit UPI or bank details. The rule is in `.cursor/rules/security-guardrails.mdc`.

## Expected behavior

An organization-admin request that includes bank or UPI changes does not persist those fields. A platform-admin request still can. Other organization profile fields save as they do today.

## Acceptance criteria

- Tests cover both roles.
- The route uses `requireOrgAdmin` or the platform-admin helper already in the file.
- No new role header is trusted.

## Likely files

- frontend/src/app/api/v1/org/settings/route.ts
- frontend/src/lib/auth/serverAuth.ts
- frontend/tests/security-phase1-auth.test.mjs
- frontend/tests/security-phase2-api.test.mjs

## Security

This is the existing boundary. Do not add a parallel check. Profile `security` is required.

## Testing strategy

Extend the phase 1 and phase 2 tests and run profile `security`.
