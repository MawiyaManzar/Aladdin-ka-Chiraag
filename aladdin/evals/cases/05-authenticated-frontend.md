---
id: 05-authenticated-frontend
title: Add an authenticated frontend feature
risk: medium
skills: repo-understanding, frontend-engineering, testing
---

## Objective

Let a signed-in donor filter their own donation history by giving type.

## Existing behavior

The donor history page is `frontend/src/app/(dashboard)/dashboard/donations/page.tsx`. Guests do not have history. Giving types are Zakat and Sadaqah.

## Expected behavior

A signed-in donor can choose Zakat or Sadaqah and see only their matching claims. A signed-out visitor is still sent to login. The filter does not change claim status.

## Acceptance criteria

- The control is on the existing history page.
- The request uses the session, not a donor id typed into the page.
- Empty results show an empty state, not an error.

## Likely files

- frontend/src/app/(dashboard)/dashboard/donations/page.tsx
- The donations API the page already calls.

## Security

The donor sees only their claims. Do not add a query parameter that selects another user.

## Testing strategy

Run profile `ui` and the donation tests in profile `security`.
