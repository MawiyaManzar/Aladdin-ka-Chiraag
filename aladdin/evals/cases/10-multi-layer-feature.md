---
id: 10-multi-layer-feature
title: Implement a multi-layer feature
risk: medium
skills: repo-understanding, task-planning, database-engineering, backend-engineering, frontend-engineering, testing, security-review, documentation
---

## Objective

Let a donor filter public campaigns by city, with the city stored on the organization, returned by the campaigns API, and shown as a filter on the existing campaigns page.

## Existing behavior

Campaigns are listed from `frontend/src/app/api/v1/campaigns/route.ts` and the public campaigns page. Organizations do not yet have a city column unless case 03 has shipped. Raised totals still come from verified claims.

## Expected behavior

An organization can store a city through the existing settings save, excluding bank fields. The public campaigns page can filter by that city. Campaign totals are unchanged.

## Acceptance criteria

- The plan has at most three phases: migration and settings, API filter, page filter.
- Each phase names files and a verification profile.
- A guest can filter. A donor id is not required.
- The feature catalog entry is updated from the code that landed.
- Bank and UPI fields stay platform-admin only.

## Likely files

- frontend/supabase/migrations/
- frontend/src/app/api/v1/org/settings/route.ts
- frontend/src/app/api/v1/campaigns/route.ts
- frontend/src/app/(public)/campaigns/page.tsx
- docs/FEATURE_CATALOG.md

## Security

Medium risk. Profile `security` for the API and settings. Profile `ui` for the page. No new public write path.

## Testing strategy

Phase 1 runs organization tests. Phase 2 runs campaign API tests. Phase 3 runs profile `ui`. The review checks each user story against those results.
