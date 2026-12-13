---
trigger: model_decision
description: How to run and interpret Aladdin verification. Use when running tests, reading a failure, or writing a completion report.
---

# Verification

Run checks through Aladdin so the result is recorded:

```bash
pnpm aladdin verify --task <id> --profile <profile>
```

Profiles and commands live in `aladdin/policies/verification.json`. `pnpm aladdin discover` lists extra commands from the project. It does not run them. Discovery only emits a fixed catalog: a package test or typecheck script, pytest, `go test`, or `cargo test`. It never executes a script body it found in a task file.

Status values:

- `passed` — the command exited 0.
- `failed` — the command exited non-zero or timed out.
- `skipped` — someone skipped it. This is not a pass.
- `not_configured` — no command is configured.
- `not_executed` — the command could not be started.

A task is complete only when every required check is `passed`, the review is consistent, and no step is pending. After a failure, record the cause with `recover`, fix that cause, and run the same profile again. The first failure is captured. Three later failures of that check block the task.
