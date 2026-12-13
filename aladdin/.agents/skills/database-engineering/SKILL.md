---
name: database-engineering
description: Changes a PostgreSQL schema or query inside the repository's existing migrations and access rules. Use when a phase adds a table, column, index, or query. Do not use it for an application-only change, and do not use it to weaken row-level security.
---

# Database engineering

## Required context

- The spec's data the feature stores.
- The migration directory the repository already uses.
- The queries that read and write the same table.

## Procedure

1. Read the latest migration pattern and one query that touches the same table. Completion: you know how this repo names migrations and how it scopes rows to an owner.
2. Add a new migration file. Completion: the file only adds what this feature stores, and existing columns keep their meaning.
3. Update the write path and the read path together. Completion: a value written by the new path is returned by the read path that the screen uses.
4. Keep row access as narrow as the existing policy for that table. Completion: the migration does not grant a public or anonymous policy that the table did not already have.
5. Mark the plan risk medium. Run the database or default test profile the plan names. Completion: verify has been run.

## Implementation guidelines

Expand a column in a new migration. A destructive drop, rewrite, or truncate is high risk and waits for `aladdin approve --confirm HIGH` from a person.

## Failure modes

- A migration that drops data to make a later step easier.
- A write to a table whose read path still ignores the new column.
- A wider RLS policy added so a screen loads.

## Verification

The plan's test profile has run after the migration file exists.

## Done

The migration matches the repo's pattern, read and write paths agree, access rules stay as narrow as before, and verify has been run.
