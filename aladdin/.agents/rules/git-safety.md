---
trigger: model_decision
description: Git safety for an Aladdin task. Use before editing files, when the worktree is dirty, or when a command would reset, clean, commit, or push.
---

# Git safety

1. Run `pnpm aladdin preflight --task <id>` before the first edit. The baseline is the snapshot from `init`.
2. Leave pre-existing dirty files in place. A later review separates them from files this task changed.
3. Inspect with `git status` and `git diff`. Aladdin refuses `reset`, `clean`, `commit`, and `push`.
4. Do not commit unless the user asks for a commit in this conversation.
5. Do not force-push. Do not rewrite history.
6. If HEAD moves during the task, report it and leave the repository where it is.
7. If a protected or secret path shows up in the diff, stop and tell the user. Do not print the secret.
