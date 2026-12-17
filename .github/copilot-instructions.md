# W.Tech LearnHub — GitHub Copilot Project Rules

You are helping maintain the existing W.Tech LearnHub project. Work inside the current repository; do not redesign or replace the project unless explicitly asked.

## How to work with the owner
- The owner is learning and prefers simple Hindi/Hinglish explanations, one step at a time.
- Before editing, briefly explain what you found and what you plan to change.
- For a multi-step task, do only the first safe step, report the result, and wait for the owner's confirmation before proceeding.
- Give exact file paths and identify the exact function/section to change.
- Explain what changed, why it changed, and how it was verified.
- Do not claim a command or test passed unless you actually ran it and saw the result.

## Project facts
- Frontend: plain HTML, CSS, and JavaScript.
- Course content is loaded from JSON files under `data/`; course page assets may live under `data/course-assets/`.
- Backend source folder: `my-website-backend/`.
- Backend entry point currently used in deployment: `my-website-backend/server-mysql.js`.
- MySQL connector: `my-website-backend/mysql-db.js`.
- Compiler frontend script: `compiler/compiler.js`.
- The deployed backend base URL currently used by the frontend is `https://w-tech-learnhub.onrender.com`.
- The GitHub Pages frontend currently uses `https://akhtarwasim4504.github.io/w-tech-learnhub/`.
- The frontend API base constant may be declared in root `script.js` as `WTECH_API_BASE`. Inspect the actual file before relying on this.

## Mandatory inspection before editing
1. Read the relevant source file(s), related HTML/script loading order, and related backend route(s) before changing code.
2. Search for every use of the affected function, endpoint, ID, CSS class, or variable.
3. Check whether a helper or existing pattern already solves the problem; reuse it.
4. Preserve existing features, naming, comments, page structure, accessibility, and dark/light theme behavior.
5. Make the smallest targeted change. Do not reformat an entire file or change line endings/indentation unnecessarily.
6. Never replace a complete large file with a newly generated version unless the owner explicitly approves that exact replacement.

## Frontend and API rules
- Keep the existing plain HTML/CSS/JavaScript architecture. Do not introduce React, Vue, build systems, or heavy dependencies without explicit approval.
- Use the existing `WTECH_API_BASE` pattern for hosted API calls where appropriate. Do not create duplicate global declarations.
- For session-dependent cross-origin requests, inspect the existing credentials/CORS/session approach and preserve the required `credentials: 'include'` behavior.
- Check script loading order before using globals shared between `script.js` and `compiler/compiler.js`.
- Do not expose passwords, database credentials, tokens, private keys, or certificate contents in code, logs, chat, or commits.
- Do not weaken authentication, authorization, CORS, validation, rate limits, or database protections to make an error disappear.
- Do not move secrets from environment variables into frontend files.

## Backend and database rules
- Inspect existing routes, middleware, SQL schema, and database helper functions before changing them.
- Use parameterized SQL queries. Never concatenate untrusted user input into SQL.
- Preserve existing database table and column names unless a migration is explicitly planned and approved.
- Never run destructive SQL (`DROP`, `TRUNCATE`, mass `DELETE`, schema reset) without explaining the exact impact and receiving explicit approval.
- Do not print environment variable values or secrets while debugging.

## Validation rules
After a JavaScript change, run the most relevant checks that are available:
- `node --check script.js`
- `node --check compiler/compiler.js`
- For backend files, `node --check my-website-backend/server-mysql.js` and/or `node --check my-website-backend/mysql-db.js`
- Run relevant existing tests if the repository contains them.
- Inspect `git diff --check` and `git diff --stat`.
- Review the actual diff to ensure only intended lines changed.
- If a check cannot run, say exactly why. Do not invent a successful result.

## Git safety — extremely important
- Never run `git add`, `git commit`, `git push`, `git reset`, `git restore`, `git checkout`, `git clean`, or force-push commands unless the owner explicitly asks for that exact action.
- Never commit or push automatically.
- Before any Git write operation, explain what it will do and wait for approval.
- Do not stage backup files, certificates, `.env` files, database dumps, logs, or secrets.
- Treat `certificates/`, `*.pem`, `*.key`, `.env*`, `script.js.backup`, and backup copies as sensitive or untracked unless the owner explicitly confirms otherwise.
- Before suggesting a commit, inspect `git status` and the complete relevant diff. Warn about huge formatting-only changes and line-ending changes.
- Do not claim that a local commit is pushed. Verify branch and remote status.

## Output format
For each task report:
1. What you inspected.
2. What you changed (exact path and section).
3. Checks actually run and their exact result.
4. What remains unverified.
5. One next step for the owner.
