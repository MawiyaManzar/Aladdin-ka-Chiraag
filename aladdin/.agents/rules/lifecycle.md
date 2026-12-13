---
trigger: model_decision
description: Follow the Aladdin loop for a non-trivial engineering task. Spec, then Planner, then Implementer on a shared Scratchpad, then Reviewer. Use when the user asks for a feature, bug fix, or multi-step change.
---

# Aladdin loop

For a non-trivial task, work in this order:

1. Spec writes `Spec.md` and asks when a product, security, data, or architecture fact is missing.
2. Planner writes at most three phases and refreshes `Scratchpad.md`.
3. Implementer executes the checklist, ticks steps, and runs `pnpm aladdin verify`.
4. Reviewer judges the user stories from evidence and recorded checks.
5. Catalog updates `docs/FEATURE_CATALOG.md` when behavior changed.

A small task is one existing file, an obvious outcome, and no schema, auth, or money change. Start it with `pnpm aladdin init --small` and one phase. Still run verify and review.

Read the skill named by the plan before editing. Skill files live in `aladdin/.agents/skills/<name>/SKILL.md`. The index is `aladdin/SKILLS.md`.

Task state lives in `.aladdin/`. After a context reset, run `pnpm aladdin status --task <id>` and continue from that phase.
