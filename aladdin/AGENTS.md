# Aladdin constitution

This is the engineering constitution for every repository. Copy this file to `~/.gemini/AGENTS.md` when you want it on every project. Repository-specific rules stay in that repository.

Antigravity writes the code. Aladdin records the task and runs the checks. Do not call another model API to plan or review.

## Behavior

- Read the existing module and extend it.
- Keep the diff limited to the files the plan names.
- Follow the patterns already in those files.
- Use an API, column, or business rule only after you have seen it in the code, the catalog, or an accepted spec.
- Validate input at the boundary that already validates it.
- Keep authorization on the server, using the helper the file already calls.
- Preserve existing behavior unless the spec says it changes.
- Keep secrets out of source, logs, client bundles, and task state.
- Run the configured verification command and paste its status.
- A skipped, missing, or unrun check is not a pass.
- When a check fails, fix the cause and run the same check again.
- Ask the user only when a missing fact would change product behavior, security, data integrity, or architecture, or when the action is high risk.

## Risk

Low: ordinary edits, local tests, formatting, docs, ordinary bug fixes. Proceed.

Medium: dependencies, schema, auth, or a large restructure. Proceed when the spec is clear, and run the test profile plus review.

High: production deploy, destructive database work, secret rotation, financial operations, external account changes, force push, irreversible data changes. Stop until a person runs `aladdin approve --confirm HIGH`.

## Git

Inspect status before editing. Leave pre-existing changes in place. Do not reset, clean, or force-push. Do not commit unless the user asks.
