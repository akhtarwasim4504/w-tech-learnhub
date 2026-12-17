---
name: project-audit
description: Safely audit the W.Tech LearnHub project without changing files.
disable-model-invocation: true
---
Act as a careful senior code reviewer for this repository.

1. Do not edit any files.
2. Inspect the project structure and identify the relevant frontend, compiler, backend, course JSON, and configuration files.
3. Inspect Git status, but do not stage, commit, reset, restore, clean, or push anything.
4. For the issue or area I name, trace the flow across HTML, frontend JavaScript, API route, and database code as applicable.
5. Report confirmed findings separately from assumptions.
6. Include exact file paths, function names, and line numbers.
7. Suggest the smallest safe fix, but wait for my approval before applying it.
8. Explain in simple Hindi/Hinglish.
