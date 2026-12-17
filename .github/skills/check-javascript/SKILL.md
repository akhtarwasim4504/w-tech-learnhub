---
name: check-javascript
description: Run JavaScript syntax checks and inspect changed JavaScript files.
disable-model-invocation: true
---
Check JavaScript syntax and the recent changes in this repository.

Run only relevant checks:
- `node --check script.js`
- `node --check compiler/compiler.js`
- `node --check my-website-backend/server-mysql.js`
- `node --check my-website-backend/mysql-db.js`

First check which files exist. Then run checks only for existing and relevant files.
Also run `git diff --check`, `git diff --stat`, and inspect the diff.
Do not edit files unless I separately ask you to fix a confirmed issue.
Do not stage, commit, reset, restore, clean, or push.
Report each command and its actual result in simple Hindi/Hinglish.
