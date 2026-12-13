---
id: 01-api-endpoint
title: Implement a simple API endpoint
risk: low
skills: repo-understanding, backend-engineering, testing
---

## Objective

Add a read-only endpoint that returns whether the campaigns API is reachable and names the build's API version string already used by the app.

## Existing behavior

Campaign reads go through `frontend/src/app/api/v1/campaigns/route.ts`. There is no health endpoint.

## Expected behavior

`GET /api/v1/health` returns 200 and a JSON body `{ "ok": true }` with no database write and no caller-supplied fields.

## Acceptance criteria

- Unauthenticated callers can read it.
- The handler does not accept a body and does not touch donations or organizations.
- A test requests the route and expects 200.

## Likely files

- frontend/src/app/api/v1/health/route.ts
- frontend/tests/

## Security

Read-only. No session, no service-role key, no tenant id in the response.

## Testing strategy

Add a node test beside the existing API tests and run the `default` verification profile.
