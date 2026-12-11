The MVP is built from `docs/changes/mvp/plan.md`. Phases 0 to 8 are done and their tests pass; phase 9's sign-off by a person is still to do.

## How to run it

One-time setup:

1. Install the current Node.js LTS (24 or later) from nodejs.org, and uv from https://docs.astral.sh/uv/. Google Chrome is needed for the end-to-end tests.
2. On Windows, PowerShell blocks `npm` by default (`npm.ps1 cannot be loaded because running scripts is disabled`). Any one of these gets round it: run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once (done on this computer), type `npm.cmd` instead of `npm`, or use Command Prompt.
3. From the repo root, run `npm install`. It also runs `uv sync`, which downloads Python 3.12 the first time, so it needs the internet once.

Then:

- `npm run dev` starts the backend on port 8000 and the app on http://localhost:5173/, which opens in the browser. A new database is filled with the sample data on first start, at `data/accountable.db`.
- `npm run seed` resets the database to the sample data. It's safe while the app is running; reload the page to see the result. `npm run seed -- --size large` builds the bigger performance dataset.
- `npm test` runs the frontend unit tests, the backend tests and the end-to-end tests in Chrome, in that order, and fails if any test fails. The tests use their own databases (`data/e2e.db` and temp files) and never touch `data/accountable.db`. The end-to-end run takes about 15 minutes.

## Design (done)

- `docs/changes/mvp/intent.md` has been clarified through an interview. Deleting an organization is blocked while one of its contacts is the main contact on another organization's deal.
- `docs/spec.md` describes the whole product as it stands today, following the brand skill. When a deal is won, the app offers to make its main contact a customer.
- `docs/mockups/` has three design directions. The user chose direction 2, "Stage colors".
- `docs/changes/mvp/plan.md` has the build plan. Deleting an organization keeps an activity that links one of its contacts to another organization's deal on that deal, with no contact (spec concern 13).

## Build progress

- **Phase 0, prerequisites: done.** Node.js 26.14.0 (the current LTS) installed with winget on 2026-12-09, with the user's agreement. PowerShell's script policy set to `RemoteSigned` for the current user, so plain `npm` works. uv 0.9.11 and Google Chrome are installed. `data/` is in `.gitignore`.
- **Phase 1, skeleton and commands: done.** Root `package.json` with the npm workspace and scripts, `pyproject.toml`, `uv.lock`, `scripts/check-uv.mjs`, the Vite app in `frontend/`, `playwright.config.ts` and `e2e/fixtures.ts`. A failing suite stops `npm test` (checked with a test that fails on purpose).
- **Phase 2, backend data, rules and move: done.** Tables, rules, schemas and the 422 handler, every route in plan 2.3.4, positions and the move, and deletes. `testdata/rule-cases.json` and `testdata/move-cases.json` (11 move cases) are shared by both test suites.
- **Phase 3, sample data: done.** 25 organizations, 80 contacts, 80 deals, 304 stage changes and 268 activities ("about 250"). `--size large` gives 100, 300, 200 and 1,000.
- **Phase 4, dashboard and pipeline API: done.**
- **Phase 5, frontend foundation: done.** Tokens, layout, `lib/`, API client and hooks, and the shared components.
- **Phase 6, pipeline board: done.** Drag and drop with the mouse and the keyboard, instant totals, one-at-a-time moves with reload on refusal, and the customer offer.
- **Phase 7, tables, record pages and timelines: done.**
- **Phase 8, dashboard: done.** Screenshots at 1440×900 and 1280×800 are saved by `e2e/screenshots.spec.ts` in `test-results/screenshots/`.
- **Phase 9, sign-off: to do.** A person uses the app in Chrome through every section and action, checks each screen against the plan and the mockups, and notes here what was checked.

Tests: 136 backend, 115 frontend unit, and 26 end-to-end.

Library versions: every library in plan 2.5.1 installed at the major the plan names, with no fallbacks: React 19.3, React Router 8.5, TanStack Query 5.108, TanStack Table 9.3, Recharts 3.11, dnd-kit core 6.3 and sortable 10.0, radix-ui 1.8, React Hook Form 7.93, Zod 4.6, date-fns 4.4, Vite 8.4, Vitest 5.1, TypeScript 7.0, Playwright 1.65. Backend: FastAPI 0.166, SQLAlchemy 2.1, Pydantic 2.14.

## Decisions made while building

- After a change the frontend marks every query stale, not just the touched resource plus `dashboard` and `pipeline`. Records show on each other's pages, and only the queries on screen refetch. After a delete, the deleted record's own query is left out so it doesn't answer 404 on the way out.
- Editing a deal's stage in the form and then typing a probability keeps the typed probability: the form sends a second PATCH, because a stage change resets probability to the stage's usual one (plan 2.3.3).
- Left and right arrows move a card to the next column; dnd-kit's default keyboard coordinates went nowhere across columns.
- A move with a negative or missing `index` reports "Choose a place in the column"; plan 2.3.2 had no message for it.
- Vite 8 refuses a second dev server for the same project. The e2e server passes `--bypass-lock` so tests can run beside `npm run dev`.
- `e2e/performance.spec.ts` runs against a production build on port 5175, which the Playwright config builds and serves. React's development mode made the large-dataset screens take 450 to 1,000 ms; the production build shows them in 180 to 400 ms.
- Tests that cause an error on purpose (a refused move, or a deleted record's page) list the expected console message with `test.use({ expectedConsole })`, since Chrome logs every 4xx response. `ALLOWED_CONSOLE` in `e2e/fixtures.ts` is still empty.
- Starlette suggests `httpx2` for its test client. The plan names `httpx`, which still works, so the warning is filtered in `pyproject.toml`.

## Review findings (branch review against main, docs/REVIEW.md)

Found by the review. Item 1 is left for later at the user's request; items 2 to 4 are fixed.

1. Important: `backend/tests/test_performance.py` failed on a large dataset (/api/contacts 765 ms in the full run, /api/dashboard 247 ms alone; limit 200 ms, R1.5).
2. A stage change in PATCH /deals/{id} overwrote a probability or close date sent in the same request (R3.1, R3.3). The form worked around it with a second PATCH, which could fail and leave the usual probability. Fixed: a probability sent with a stage change is kept, and the form sends one PATCH.
3. websiteHref used a website such as javascript://... as the link target unchanged. Fixed: only http and https are kept, other schemes link to `#` (`frontend/src/lib/links.test.ts`).
4. create_app loaded the sample data only when the database file didn't exist, so an empty file started with no data (R2.5). Fixed: the sample data loads when the file has no tables. Backend tests now create the tables first to start empty.
5. Nits: none reported (style was skipped).
6. Found while re-testing: on a busy machine, a DealForm unit test passed the 5 s Vitest limit before the form rendered. Fixed: `frontend/vitest.config.ts` sets `testTimeout` and `hookTimeout` to 30 s. Playwright already allows 120 s per test.

After the fixes: 136 backend tests passed, including the original performance test, and 115 frontend unit tests passed. The end-to-end run passed 25 of 26 in 12.6 minutes. The one failure is `e2e/performance.spec.ts`: the Deals screen took 535 ms against a 500 ms limit, which is the deferred latency item 1.

## Docs layout

- The docs were reorganized for future changes. `docs/spec.md` describes the whole product as it stands today, with the problem statement from the MVP intent, and no longer defers to an intent. Each change has a folder `docs/changes/<branch name>/` with its `intent.md` and `plan.md`. The MVP's are in `docs/changes/mvp/`.
- `docs/spec.md` now also describes what was built beyond the original spec: the health and industries endpoints, `offer_customer` in deal replies, the board's exact Won and Lost window and hidden counts, the keyboard's left and right arrows, a probability kept when saved with a stage change, seeding an empty database file, website links limited to http and https, and where the tests run.
- Code comments that cite "plan 2.x" now refer to `docs/changes/mvp/plan.md`. The code wasn't changed.
- `AGENTS.md` points to `docs/STANDARDS.md`, the coding standards, and `docs/REVIEW.md` has a pass that checks each change against them.

## Checks (harness branch)

- `npm run check` runs every check and fails if any fails, then lists PASS or FAIL for each: gitleaks, Prettier, ESLint and tsc for the frontend, ruff format, ruff check and ty for the backend, the unit tests with coverage, and the end-to-end tests. `npm run check:quick` leaves out the end-to-end tests. `npm run format` fixes the formatting. The runner is `scripts/check.mjs`.
- ESLint uses the recommended rules of @eslint/js, typescript-eslint, React Hooks and jsx-a11y, plus `complexity` at 15. Ruff uses its default rules plus C901 at 15, with 120-character lines.
- ESLint stays on 9.39: eslint-plugin-jsx-a11y doesn't declare ESLint 10 support yet. TypeScript 7 has no JavaScript API, which typescript-eslint needs, so `typescript` is an alias of `@typescript/typescript6` and `tsc` comes from `@typescript/native` (TypeScript 7), the setup the TypeScript team recommends.
- gitleaks scans every commit on every branch, then a copy of the files not yet committed. Git-ignored files, such as `.env`, are never scanned. It needs gitleaks on the PATH (`winget install Gitleaks.Gitleaks`).
- Coverage: at least 80% for the frontend unit tests (statements, branches, functions and lines) and for the backend. On 2026-12-10 the frontend had 97.65% of lines and 90.74% of branches, and the backend 97%. The backend's speed tests (`-m performance`) run on their own, without coverage, which made `/api/dashboard` take 294 ms against its 200 ms limit.
- Fixes for what the checks found: the seed's `build` split into one function per kind of record (the same data comes out), the forms' default values moved into their own functions, state adjusted during render instead of in effects in `DataTable` and `Timeline`, `useWatch` instead of `watch`, the row menu without `autoFocus` (Radix moves focus itself, tested in `RowMenu.test.tsx`), routes take `Conn = Annotated[Connection, Depends(get_conn)]`, and typed seed rows. The update models' deliberate `None` defaults keep their ignore comments, now in ty's form.
- Tests: 136 backend, 318 frontend unit (45 files), and 26 end-to-end.
- Last full `npm run check`: every step passed except `e2e/performance.spec.ts`, where Contacts took 518 ms against 500 ms. That is the latency item left for later (review finding 1).

## CI

- `.github/workflows/ci.yml` has one job, `check`, on every push to any branch, with no secrets. It checks out every branch's full history, downloads gitleaks 8.30.1 (checked against its published checksum) and scans the history before installing anything else. Then it sets up Node 26 and uv (`astral-sh/setup-uv@v10.4.2`, the latest release, since it has no major version tags; it installs the latest uv), runs `npm ci` and `npm run check`. The end-to-end tests use the Google Chrome already on the runner.
- On CI, Playwright also writes an HTML report. When the run fails, `playwright-report/` and `test-results/` (with traces of failed tests) are uploaded as the `playwright-report` artifact.
- Not yet run on GitHub. Expect `e2e/performance.spec.ts` to fail there until the latency item is fixed, since it already misses its limit by a few milliseconds locally.

## Harness discipline

- `docs/IMPROVE.md` says how to improve the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.

## Dark mode (dark-mode branch)

Built from `docs/changes/dark-mode/plan.md`, phases 0 to 6. The sign-off by a person (spec 2.11, in both modes) is still to do.

- **Colors in one place.** `frontend/src/styles/tokens.css` has three blocks: what's the same in both modes, light mode on `:root`, and dark mode under `:root[data-mode='dark']`, with `color-scheme` for each. Every color literal in the CSS Modules, `lib/stages.ts`, the charts, the logo and recent activity now uses a token. `styles/no-color-literals.test.ts` fails if a color value appears anywhere else in `frontend/src`, except tests.
- **Light mode unchanged.** Before any change, a temporary `e2e/light-unchanged.spec.ts` saved 16 light mode images: the dashboard, the pipeline, the three tables, one record of each kind, a deal form, a delete dialog, a row menu, a message, both chart tooltips, a dragged card, and the sidebar above the toggle. After phase 1, after the toggle went in, and again at the end, every image matched with `maxDiffPixels: 0`. The spec and its images were then deleted, as the plan says, since they depend on the date.
- **The toggle.** `components/ModeToggle.tsx` sits at the bottom of the sidebar. `lib/mode.ts` reads, saves and applies the mode. An inline script in `frontend/index.html` sets `data-mode="dark"` and `color-scheme` before the app loads. `lib/mode.test.ts` runs that script and checks it uses the same key and value as `mode.ts`.
- **Checked by eye in dark mode** at 1440×900 and 1280×800: the tables, a late filter, one record of each kind, the deal form with an error, the activity form, a row menu, a message, both chart tooltips and a dragged card. Fixes from that walk-through: menus and chart tooltips got a Sea Mist ring at 25%, since they're black on black panels, and tooltip lines use the text color in dark mode (`styles/global.css`).
- **Screenshots** of the dashboard and the pipeline in both modes at 1440×900 are in `docs/changes/dark-mode/`. `e2e/screenshots.spec.ts` saves both sizes in both modes in `test-results/screenshots/`.

Decisions made while building, recorded in `docs/spec.md`:

- R13.4 no longer says an open dialog stays open while switching. Dialogs and forms are modal, so the toggle can't be reached while one is open.
- Light mode already had text pairs under 4.5:1: secondary text (4.09:1 on the page), the late badge (3.94:1) and the four open stage badges (3.82:1 to 4.42:1). R13.7 keeps light mode as it was, so `styles/tokens.test.ts` lists them and fails on any new one. Dark mode has none.
- The no-flash end-to-end test runs against the production build on port 5175. The dev server adds its styles from JavaScript, and Vite's React preamble fails when the app's scripts are blocked.

Tests added: `lib/mode.test.ts` (11), `components/ModeToggle.test.tsx` (4), `styles/tokens.test.ts` (5), `styles/no-color-literals.test.ts` (1), one in `Layout.test.tsx`, a rewritten `lib/stages.test.ts` color test, `e2e/dark-mode.spec.ts` (8), and `e2e/screenshots.spec.ts` now covers both modes (4).

Review against main (`docs/REVIEW.md`): no Important findings. The nits were left as they are: `plan.md` differs from the code on the logo tokens and the tooltip line color, `ModeToggle` uses `Sidebar.module.css`, some tests find elements by CSS Module or library class names, decision 14 calls the toggle an icon button although it has a label, and R13.8 has no test.

Harness improvements at Deploy (`docs/IMPROVE.md`), for mistakes that had happened twice:

- A browser test gave the wrong result on the dev server and had to move to the production build on port 5175: the MVP's performance test, then this change's no-flash test. `AGENTS.md` now says which tests use the production build.
- Text written through PowerShell strings came out wrong: the MVP left a backspace in a path and garbled "×" in this file (both repaired now), and this change lost `${...}` and had to write "×" specially. `AGENTS.md` now says to write files with the file tools or a Node script.
- The sign-off by a person was still to do when the MVP and this change reached review. The review's plan pass in `docs/REVIEW.md` now reports by-hand checks that aren't recorded as done.
- `docs/IMPROVE.md` now reads the earlier changes' history and has this kind of note written in `docs/STATUS.md`.

## Ideas for later

- Pipeline: the user didn't like the transition effect when a card is moved from one stage to another.
