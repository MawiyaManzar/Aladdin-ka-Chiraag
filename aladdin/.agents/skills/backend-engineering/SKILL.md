---
name: backend-engineering
description: Implements a server change inside the existing API, validation, and auth helpers. Use when a phase edits request handlers or server-side domain logic. Do not use it for page layout or SQL schema design.
---

# Backend engineering

## Required context

- The current phase in `Plan.md` and the Scratchpad checklist.
- The handler or service the plan names.
- The repository auth and validation helpers those files already call.

## Procedure

1. Read the handler the plan names and the helpers it calls. Completion: you can state the status codes and the auth check that already exist.
2. Change that handler so the phase's Done when line becomes true. Completion: the new branch calls the existing helper instead of a new parallel check.
3. Validate external input at the boundary the file already uses. Completion: a missing or malformed field returns the same error shape as the neighboring handler.
4. Keep authorization on the server. Completion: the code path you touched still resolves the caller from the session, not from a client-supplied role.
5. Run the phase's verification profile. Completion: `pnpm aladdin verify --task <id> --profile <profile>` has been run, and its status line is the process output.

## Implementation guidelines

Match the neighboring handler's structure. Add a field to an existing response only when the spec names it.

## Failure modes

- A new auth helper beside the one the file already imports.
- Trusting an id, role, or amount from the request body.
- Swallowing an error to make the handler return success.

## Verification

The configured profile for this phase has been executed.

## Done

The phase's Done when line is true, the handler still uses the existing auth and validation path, and verify has been run.
