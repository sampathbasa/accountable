# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of what the product is and does today, with an index of the areas. Read it first.
- `docs/specs/<area>.md`: the detail of each area, such as `docs/specs/deals.md`. Read only the area files the current change touches, found through the index in `docs/spec.md`. Keep the files a change affects up to date in the same change, and update the summary and index in `docs/spec.md` when the product's scope or the areas change.
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with the change's `intent.md` (what the change is for) and `plan.md` (how it's built). Read only the current branch's folder; the others are past changes.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge.

Update `docs/STATUS.md` when you finish a piece of work

When the build departs from the change's `plan.md`, correct `plan.md` in the same commit as the code, so the plan, the spec and the code agree at review.

## Checks

- `npm run check` runs every check and fails if any fails: gitleaks, Prettier, ESLint and tsc for the frontend, ruff format, ruff check and ty for the backend, then the tests with at least 80% unit test coverage, including the end-to-end tests. Run it before you say a change is done.
- `npm run check:quick` is the same without the end-to-end tests, for quick feedback while you work.
- `npm run format` fixes the formatting of the frontend and the backend.
- CI (`.github/workflows/ci.yml`) runs on every push to any branch: gitleaks over every branch's history first, then `npm run check:quick`, which leaves out the end-to-end tests. A second job, `e2e`, runs the end-to-end tests once that passes, and uploads the Playwright report when they fail. A third, `docker`, builds the image from the `Dockerfile` at the same time, without pushing it.
- The full `npm run check` and the end-to-end tests take about 15 minutes on this machine. Start them as a background job and read their output file, so a tool timeout doesn't cut them off.
- Fix what the checks find. Don't loosen a rule, a limit or a setting, or add an ignore comment, without asking the user first.
- ui-check runs against `npm run dev:test`, signed in as `test@example.com` with the password `test-password`. That mode needs no `.env` and never reaches Supabase.
- An end-to-end test that depends on how the app loads, such as its speed, its first paint or what happens with scripts blocked, runs against the production build on port 5175, not the dev server. The dev server's tooling changes what such a test measures.

## Editing files on Windows

- Write and edit files with the file tools, or with a Node script saved to a file. Don't build file contents in PowerShell strings: in double quotes, a backtick and `$` are escapes (`` `b `` becomes a backspace, `${...}` disappears), and Windows PowerShell can write non-ASCII characters such as × as garbage.
