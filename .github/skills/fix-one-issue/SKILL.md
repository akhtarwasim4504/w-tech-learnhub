---
name: fix-one-issue
description: Diagnose and fix one specific W.Tech LearnHub issue with minimal changes.
disable-model-invocation: true
---
Fix only this issue: [DESCRIBE THE ISSUE].

Rules:
- First inspect all relevant files and trace the cause. Do not guess.
- Before editing, tell me the likely cause and exact files/sections you intend to change.
- Make the smallest targeted change; do not reformat whole files.
- Preserve existing behavior and security.
- Do not touch unrelated files.
- Run the relevant syntax checks/tests after editing.
- Show the diff summary and explain the change in simple Hindi/Hinglish.
- Do not stage, commit, or push.
- If the cause is uncertain or a change could affect authentication/database/deployment, stop and ask before proceeding.
