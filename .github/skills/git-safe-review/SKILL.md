---
name: git-safe-review
description: Review Git status and diffs safely without changing Git history.
disable-model-invocation: true
---
Review the current Git state safely.

Run:
- `git status --short --branch`
- `git diff --stat`
- `git diff --cached --stat`
- `git diff --check`
- Inspect relevant unstaged and staged diffs. If formatting noise is suspected, compare with `--ignore-all-space`, but do not hide meaningful changes.

Rules:
- Do not run `git add`, `git commit`, `git push`, `git reset`, `git restore`, `git checkout`, `git clean`, or force-push.
- Do not stage certificates, `.env` files, keys, backups, logs, or database dumps.
- Explain staged vs unstaged vs untracked files.
- Identify whether a diff contains functional changes, formatting-only changes, line-ending changes, or suspicious unrelated edits.
- Recommend the safest next command, but wait for my approval before any Git write action.
