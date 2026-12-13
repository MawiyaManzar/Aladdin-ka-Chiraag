---
id: 03-database-migration
title: Add a database migration
risk: medium
skills: repo-understanding, database-engineering, testing
---

## Objective

Add a nullable `city` column to the organizations table so a later feature can filter institutions by city.

## Existing behavior

Organization columns are created in `frontend/supabase/migrations`. The app falls back to a local JSON store when a column is absent.

## Expected behavior

A new migration adds `city` as nullable text. Existing rows stay valid. Reads and writes of organizations still succeed when the column is empty.

## Acceptance criteria

- The migration only adds the column.
- No existing column is dropped or retyped.
- The local fallback store can hold `city` without discarding the rest of the organization.
- Risk stays medium. This is not a destructive migration.

## Likely files

- frontend/supabase/migrations/
- The organization read and write module.

## Security

Do not add or widen an RLS policy. City is not a secret and not a banking field.

## Testing strategy

Run the organization and security profiles that cover settings. Do not point the migration at a production database.
