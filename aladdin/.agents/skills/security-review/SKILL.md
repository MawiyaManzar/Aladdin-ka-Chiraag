---
name: security-review
description: Checks a change against authentication, authorization, tenant, and secret boundaries already in the repository. Use when a phase touches auth, money, uploads, or private data. Do not use it to approve a high-risk action or to loosen a check.
---

# Security review

## Required context

- The repository security rule and auth helpers.
- The diff for this task.
- The plan's risk level.

## Procedure

1. List the inputs that cross a trust boundary in the diff. Completion: each input is named with the helper that validates it, or marked missing.
2. Confirm the caller is taken from the server session on every changed mutation. Completion: no new path trusts a client role, email pattern, or storage flag.
3. Confirm a tenant or owner constraint still wraps reads and writes of private rows. Completion: the changed query cannot return another owner's row by changing an id in the request.
4. Confirm secrets stay in server configuration and out of client bundles, logs, and `.aladdin` state. Completion: the diff adds no secret to a public env name or to a report.
5. Run the `security` profile when `verification.json` defines one, otherwise the default test profile. Completion: verify has been run. A failure goes to the debugging skill.

## Implementation guidelines

Reuse the existing auth helper. Medium-risk auth work still needs the test profile before review. High-risk work waits for a person to run `aladdin approve --confirm HIGH`.

## Failure modes

- A second permission check that drifts from the helper.
- A broader storage or database policy added so a screen loads.
- Printing a token while explaining a failure.

## Verification

The security or default test profile has been run, and review includes its status.

## Done

Boundary inputs are validated, authorization still comes from the server, private rows stay scoped, and the security check has been run.
