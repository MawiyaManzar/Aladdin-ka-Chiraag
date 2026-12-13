# Skill index

Load a skill's `SKILL.md` only when the task matches it. The description on each skill is the trigger. This page is the map.

| Task | Skills |
| --- | --- |
| Any non-trivial change, before planning | `repo-understanding` |
| Writing or revising the plan | `task-planning` |
| API route, server action, domain logic | `backend-engineering`, `testing` |
| Page, form, or client behavior | `frontend-engineering`, `testing` |
| Migration, table, or query | `database-engineering`, `testing` |
| A failing check or a reproduced bug | `debugging`, `testing` |
| Before the completion report | `code-review` |
| Auth, money, uploads, private data | `security-review`, `testing` |
| Behavior a reader or the catalog must learn | `documentation` |

Role files that use these skills:

| Role | File |
| --- | --- |
| Spec | `aladdin/.agents/agents/Spec.md` |
| Planner | `aladdin/.agents/agents/Planner.md` |
| Implementer | `aladdin/.agents/agents/Implementer.md` |
| Reviewer | `aladdin/.agents/agents/Reviewer.md` |
| Catalog | `aladdin/.agents/agents/Catalog.md` |

Planner and Implementer share `.aladdin/tasks/<id>/Scratchpad.md`.
