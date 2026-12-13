# Aladdin benchmark report

Cases found: 10

- 01-api-endpoint: Implement a simple API endpoint (risk low; skills repo-understanding, backend-engineering, testing)
- 02-fix-bug: Fix an existing bug (risk low; skills repo-understanding, debugging, testing)
- 03-database-migration: Add a database migration (risk medium; skills repo-understanding, database-engineering, testing)
- 04-input-validation: Implement input validation (risk medium; skills backend-engineering, security-review, testing)
- 05-authenticated-frontend: Add an authenticated frontend feature (risk medium; skills repo-understanding, frontend-engineering, testing)
- 06-role-based-access: Implement role-based access control (risk medium; skills security-review, backend-engineering, testing)
- 07-failing-test: Diagnose a failing test (risk low; skills debugging, testing)
- 08-refactor-service: Refactor an existing service (risk medium; skills repo-understanding, backend-engineering, testing)
- 09-regression-tests: Add regression tests (risk low; skills testing, security-review)
- 10-multi-layer-feature: Implement a multi-layer feature (risk medium; skills repo-understanding, task-planning, database-engineering, backend-engineering, frontend-engineering, testing, security-review, documentation)

## What this run measured
Case files are scenarios for Antigravity. This command checks that each scenario is complete enough to run.
Harness behavior (pass, fail, skip, retry limits, protected paths, preserved edits, report accuracy) is measured by `pnpm test` in `aladdin/`.
A skipped verification check is not a pass.

Result: cases complete
