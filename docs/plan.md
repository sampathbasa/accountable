# Plan: the Accountable MVP

This plan is meant to be enough to build the MVP without reading anything else. It restates every decision the build depends on: the commands, the database, the API, the rules, the screens, the sample data and the tests. `docs/spec.md` has the reasoning behind the decisions, and requirement IDs such as R3.1 point back to it for anyone who wants that. The two mockup screenshots are the only other files you need open while building: `docs/mockups/2-stage-colors/dashboard.png` and `docs/mockups/2-stage-colors/pipeline.png`.

The plan has four sections: Files that change, Order of work, Risks and Proof. Section 2 holds the build detail, phase by phase.

**What we're building.** Accountable is a sales CRM for one salesperson selling B2B software, running on their own computer in Google Chrome. It has five sections: Dashboard, Pipeline, Deals, Contacts and Organizations. It keeps four kinds of record (organization, contact, deal, activity) plus a log of stage changes, in a local SQLite file. It runs offline after a one-time setup. Out of scope: sign-in, several users, record owners, dark mode, phone layouts, AI, email or calendar integrations, currencies other than US dollars, reports beyond the dashboard, tags, custom fields, changing the stages, import and export.

---

## 1. Files that change

Only docs exist today. Everything below is new unless it says otherwise.

### Repo root

| File | What it holds |
|---|---|
| `package.json` | npm workspace (`"workspaces": ["frontend"]`), the scripts in 2.1, dev dependencies `concurrently` and `@playwright/test` |
| `package-lock.json` | Written by npm |
| `pyproject.toml` | Python `>=3.12,<3.13`; dependencies `fastapi`, `uvicorn[standard]`, `sqlalchemy>=2`, `pydantic>=2`; dev group `pytest`, `httpx`; `[tool.uv] package = false`; `[tool.pytest.ini_options] pythonpath = ["."]`, `testpaths = ["backend/tests"]` |
| `.python-version` | `3.12` |
| `uv.lock` | Written by uv |
| `playwright.config.ts` | E2E set-up (2.8) |
| `scripts/check-uv.mjs` | Run by `postinstall`. Exits with a clear message if `uv` isn't on the PATH |
| `testdata/rule-cases.json` | Shared cases for late, overdue, upcoming and expected revenue, read by both the pytest and the Vitest suites so the two sides can't drift |
| `testdata/move-cases.json` | Shared cases for moving a deal on the board: columns before, the move, columns and totals after |
| `.gitignore` | **Changed.** Add `data/` |
| `docs/STATUS.md` | **Changed** after each phase. Ends with the setup and run instructions in 2.1 |
| `docs/plan.md` | This file |
| `README.md` | Not changed. It's the course's own guide |

### Backend, `backend/`

| File | What it holds |
|---|---|
| `__init__.py`, `app/__init__.py`, `app/routers/__init__.py`, `tests/__init__.py` | Package markers, so `python -m backend.app.seed` works from the repo root |
| `app/main.py` | The FastAPI app. Mounts the routers under `/api`, installs the 422 error handler (2.3.4), and on start creates `data/` and the tables, and seeds a new database |
| `app/db.py` | Engine, the five tables and indexes (2.3.1), foreign keys on per connection, a `get_conn` dependency that opens one transaction per request |
| `app/clock.py` | `today()` and `now()` in local time. If `ACCOUNTABLE_TODAY` is set (tests only), today is that date and now is that date at 12:00 |
| `app/rules.py` | Pure functions for every rule in 2.3.3, with no database access |
| `app/deletes.py` | Delete checks and deletes (2.3.5) |
| `app/positions.py` | Placing deals in a column and renumbering (2.3.6) |
| `app/schemas.py` | Pydantic models for every request and reply (2.3.4) |
| `app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, `pipeline.py` | The routes in 2.3.4 |
| `app/seed.py` | Sample data (2.4). `python -m backend.app.seed` resets the database; `--size large` builds the performance dataset |
| `tests/conftest.py` | Fixtures: a fresh database file in a temp folder, a `TestClient`, a fixed today of Wednesday 9 December 2026, and small builders for records |
| `tests/test_*.py` | Listed in section 4 |

### Frontend, `frontend/`

| File | What it holds |
|---|---|
| `package.json` | Dependencies in 2.5.1. Scripts `dev` (`vite`), `build`, `test` (`vitest run`) |
| `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json` | Vite set-up (2.5.1) |
| `vitest.config.ts`, `src/test/setup.ts` | jsdom, Testing Library, `TZ` handling for date tests |
| `src/main.tsx`, `src/App.tsx` | Fonts and styles import, Query client, router, layout |
| `src/styles/tokens.css`, `src/styles/global.css` | CSS variables from 2.5.2, base element styles |
| `src/lib/money.ts`, `dates.ts`, `stages.ts`, `rules.ts`, `board.ts` | Formatting, stage data, late and overdue rules, and `applyMove` for the board's instant update |
| `src/api/client.ts`, `types.ts`, `organizations.ts`, `contacts.ts`, `deals.ts`, `activities.ts`, `dashboard.ts`, `pipeline.ts` | Fetch wrapper, reply types matching 2.3.4, and TanStack Query hooks |
| `src/components/` | `Layout`, `Sidebar`, `Logo`, `PageHeader`, `Panel`, `Button`, `DataTable`, `SearchBox`, `FilterTabs`, `RowMenu`, `Dialog`, `ConfirmDelete`, `Badge`, `StageBadge`, `StatusBadge`, `Money`, `DateText`, `LateBadge`, `Toaster`, `Timeline`, `ActivityForm`, `OrganizationForm`, `ContactForm`, `DealForm`, `StageControl`, `Field`, `EmptyState`, each with a `.module.css` where it has styles |
| `src/pages/` | `Dashboard`, `Pipeline`, `Deals`, `DealPage`, `Contacts`, `ContactPage`, `Organizations`, `OrganizationPage`, `NotFound` |
| `src/pages/dashboard/` | `TopPanel`, `StageRibbon`, `RevenueChart`, `WonLostChart`, `SalesFunnel`, `FollowUps`, `RecentActivity` |
| `src/pages/pipeline/` | `Board`, `Column`, `DealCard`, `useMoveDeal` |
| `src/**/*.test.ts(x)` | Listed in section 4 |

### End to end, `e2e/`

| File | What it holds |
|---|---|
| `fixtures.ts` | A Playwright `test` that re-seeds the e2e database before each test and fails on any console error or page error |
| `helpers.ts` | `dragCard`, `api` (reads `/api/*` to compare figures), `openRowMenu` |
| `*.spec.ts` | Listed in section 4 |

---

## 2. Order of work

Work through the phases in order. Each ends with a "done when" check, its tests passing, and a line in `docs/STATUS.md`. The pipeline move is the riskiest part (section 3.2), so its backend half is built in phase 2 and the board comes straight after the frontend foundation, before the tables.

### Phase 0: Prerequisites

1. Install the current Node.js LTS (24 or later; this computer has 22.20). `docs/TECH_STACK.md` requires 24 or later, and the user decided on 2026-12-09 to upgrade rather than accept 22. Use the installer from nodejs.org, which needs admin rights and replaces the machine's Node for every project, so check with the user first.
2. On Windows, PowerShell blocks `npm` by default (`npm.ps1 cannot be loaded because running scripts is disabled`). This computer does it today. There are three ways round it: type `npm.cmd` instead of `npm`, run the commands in Command Prompt, or, with the user's agreement, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. The setup notes in `docs/STATUS.md` give all three.
3. Check `uv --version` works (0.9.11 is installed) and Google Chrome is installed.
4. Add `data/` to `.gitignore`.

Done when `node --version` shows 24 or later and `npm --version` runs in the shell the user will use.

### Phase 1: Skeleton and commands

#### 2.1 Commands

Root `package.json` scripts:

| Script | Runs |
|---|---|
| `postinstall` | `node scripts/check-uv.mjs && uv sync` |
| `dev` | `concurrently -k -n api,web -c auto "uv run uvicorn --factory backend.app.main:create_app --port 8000 --reload --reload-dir backend" "npm run dev -w frontend"` |
| `seed` | `uv run python -m backend.app.seed` |
| `test` | `npm run test:frontend && npm run test:backend && npm run test:e2e` |
| `test:frontend` | `npm test -w frontend` |
| `test:backend` | `uv run pytest` |
| `test:e2e` | `playwright test` |

npm runs scripts through `cmd.exe` on Windows and `sh` elsewhere, and `&&` works in both. Use no shell-specific syntax (no `export`, no `$VAR`); set environment variables in config files or with Playwright's `env`.

- `npm install` is the one-time setup. The first `uv sync` downloads Python 3.12, which needs the internet once.
- `npm run dev` starts the backend on 8000 and Vite on 5173, and Vite opens `http://localhost:5173/`.
- `npm run seed` resets `data/accountable.db` (or `ACCOUNTABLE_DB`) to the sample data and prints the file it reset and the counts.
- Environment variables, all optional: `ACCOUNTABLE_DB` (database file path, default `data/accountable.db`), `ACCOUNTABLE_TODAY` (tests only), `API_PORT` (the port Vite proxies to, default 8000), `ACCOUNTABLE_OPEN` (`0` stops Vite opening a browser).

#### Steps

1. Root `package.json`, `pyproject.toml`, `.python-version`, `scripts/check-uv.mjs`; run `npm install`.
2. `backend/app/main.py` with `create_app()` (2.3.1) and `GET /api/health` returning `{"ok": true}`.
3. A first `backend/app/seed.py` whose `reset` only creates `data/` and the (still empty) tables, so the e2e config in 2.8 works from the start. Phase 3 fills it in.
4. Vite React TypeScript app in `frontend/` with the proxy and `server.open` set (2.5.1). The page shows "Accountable" and the health reply.
5. `playwright.config.ts` and `e2e/fixtures.ts` (2.8), and `e2e/smoke.spec.ts` that loads the page.
6. Vitest and pytest suites with one passing test each.

Done when, from a clean clone, `npm install`, `npm run dev` and `npm test` work on Windows, and `npm test` fails if any one suite fails (check by breaking a test on purpose).

### Phase 2: Backend data, rules and move

#### 2.3.1 Database

SQLite at `ACCOUNTABLE_DB`.

- **Engine.** `db.py` has `make_engine(path)`, which creates the folder if needed and calls `create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})`. FastAPI runs sync routes in a thread pool, so the same-thread check must be off. Nothing reads `ACCOUNTABLE_DB` at import time.
- **App factory.** `main.py` has `create_app(db_path: str | None = None)`. It reads `ACCOUNTABLE_DB` (default `data/accountable.db`) only when `db_path` is None, makes the engine, stores it on `app.state.engine`, creates the tables and seeds a new file. There is no module-level `app`, so importing `backend.app.main` never touches a database; uvicorn is always started with `--factory backend.app.main:create_app`. Tests call `create_app(tmp_path / "test.db")`.
- **Pragmas.** A SQLAlchemy `connect` event runs `PRAGMA foreign_keys=ON`, `PRAGMA journal_mode=WAL` and `PRAGMA busy_timeout=5000` on the DBAPI cursor. These three are the only SQL strings in the code, because SQLAlchemy Core has no construct for pragmas. WAL and the timeout let the seed run while the app is open.
- **Connections and commits.** `get_conn` is a yield dependency that opens `engine.connect()`, yields it, rolls back if the route raised, and closes it. A route that writes calls `conn.commit()` itself as its last step before returning, so a failed commit becomes a 500 rather than a lost write after a 200. Everything a request writes is in that one transaction.
- **Tables** are SQLAlchemy Core `Table` objects, created with `metadata.create_all`. No migrations tool in the MVP.

| Table | Column | Type | Rules |
|---|---|---|---|
| `organizations` | `id` | integer | primary key |
| | `name` | text | not null |
| | `website`, `industry`, `notes` | text | nullable |
| | `created_at`, `updated_at` | text | not null, local date-time |
| `contacts` | `id` | integer | primary key |
| | `name` | text | not null |
| | `email`, `phone`, `job_title` | text | nullable |
| | `organization_id` | integer | nullable, foreign key to `organizations.id` |
| | `status` | text | not null, check in `lead`, `qualified`, `customer` |
| | `created_at`, `updated_at` | text | not null |
| `deals` | `id` | integer | primary key |
| | `name` | text | not null |
| | `organization_id` | integer | not null, foreign key |
| | `main_contact_id` | integer | nullable, foreign key to `contacts.id` |
| | `stage` | text | not null, check in `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| | `value_cents` | integer | not null, check 0 to 100,000,000,000 |
| | `probability` | integer | not null, check 0 to 100 |
| | `close_date` | text | nullable, `YYYY-MM-DD` |
| | `position` | integer | not null, 0 at the top of the column |
| | `created_at`, `updated_at` | text | not null |
| `activities` | `id` | integer | primary key |
| | `type` | text | not null, check in `note`, `call`, `email` |
| | `contact_id` | integer | nullable, foreign key |
| | `deal_id` | integer | nullable, foreign key |
| | `description` | text | not null |
| | `occurred_at` | text | not null, local date-time |
| | `follow_up_date` | text | nullable, `YYYY-MM-DD` |
| | `done` | boolean | not null, default false |
| | `created_at`, `updated_at` | text | not null |
| | | | table check: `contact_id IS NOT NULL OR deal_id IS NOT NULL` |
| `stage_changes` | `id` | integer | primary key |
| | `deal_id` | integer | not null, foreign key |
| | `from_stage` | text | nullable (null when the deal was added) |
| | `to_stage` | text | not null |
| | `changed_at` | text | not null, local date-time |

- Foreign keys have no `ON DELETE` action. Deletes are done in Python (2.3.5), and the foreign keys catch any mistake by refusing the delete.
- Indexes: every foreign key column, `deals(stage, position)`, `activities(follow_up_date, done)`, `stage_changes(deal_id, changed_at)`.
- Dates are `YYYY-MM-DD`. Date-times are local time without a zone, `YYYY-MM-DDTHH:MM:SS`. Everything runs on one computer, so local time is the only time.
- Money is whole cents everywhere: in the database, the API and the frontend's state. Only forms show dollars.

#### 2.3.2 Field rules

Text is trimmed before checks, and empty text after trimming is stored as null. A required text field can't be blank. Where a field has two messages, the first is for missing, blank or the wrong type, and the second is for too long or out of range. A field with one message uses it for every failure. Money, probability and id fields are Pydantic `StrictInt`, so `12.0` and `"1200"` are refused rather than converted.

| Record | Field | Rule | Error message |
|---|---|---|---|
| Organization | name | required, ≤ 200 | "Enter a name for the organization" / "Keep the name to 200 characters" |
| | website | ≤ 200. Stored as typed; shown as a link with `https://` added if it has no scheme | "Keep the website to 200 characters" |
| | industry | ≤ 100. The form suggests industries already used | "Keep the industry to 100 characters" |
| | notes | ≤ 5,000 | "Keep the notes to 5,000 characters" |
| Contact | name | required, ≤ 200 | "Enter a name for the contact" |
| | email | matches `^[^@\s]+@[^@\s]+\.[^@\s]+$` if given, ≤ 200 | "Enter an email address like name@company.com" |
| | phone | ≤ 50, any format | "Keep the phone number to 50 characters" |
| | job_title | ≤ 200 | "Keep the job title to 200 characters" |
| | organization_id | an existing organization, or null | "Choose an organization from the list" |
| | status | `lead`, `qualified` or `customer`; default `lead` | "Choose a status" |
| Deal | name | required, ≤ 200 | "Enter a name for the deal" |
| | organization_id | required, existing | "Choose the organization for this deal" |
| | main_contact_id | existing contact or null; any organization | "Choose a contact from the list" |
| | stage | one of the six; default `new` | "Choose a stage" |
| | value_cents | required integer, 0 to 100,000,000,000 | "Enter the deal's value in US dollars" / "Keep the value to US$1,000,000,000" |
| | probability | integer 0 to 100; default the stage's usual probability | "Enter a probability from 0 to 100" |
| | close_date | valid date or null | "Enter a date like 9 Dec 2026" |
| Activity | type | `note`, `call` or `email` | "Choose note, call or email" |
| | contact_id, deal_id | each existing or null; at least one set | "Choose a contact or a deal" |
| | description | required, ≤ 5,000 | "Describe what happened" |
| | occurred_at | required date-time; the form defaults to now | "Enter when it happened" |
| | follow_up_date | valid date or null | "Enter a date like 9 Dec 2026" |
| | done | boolean; default false. Forced to false when there's no follow-up date | |

#### 2.3.3 Rules

Stages in order: `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`. Labels: New, Qualified, Proposal, Negotiation, Won, Lost.

- **Usual probability:** new 10, qualified 25, proposal 50, negotiation 75, won 100, lost 0.
- **Open:** stage is new, qualified, proposal or negotiation.
- **Expected revenue of a deal:** `(value_cents * probability + 50) // 100`, whole cents, rounded half up. Totals add up each deal's figure. The frontend uses the same formula.
- **Stage change** (any path: form, deal page, board):
  1. probability becomes the new stage's usual probability, replacing any value sent with the request;
  2. if the new stage is won or lost, close date becomes today, replacing any value sent. Moving from won or lost back to an open stage keeps the close date as it was (a decision from 2026-12-09), so the deal may show as late until the user sets a new date. That's intended: it prompts them to;
  3. a stage change row is written: from, to, now;
  4. the deal goes to the place the move asked for, or the top of the new column (2.3.6).
- **Edit without a stage change:** probability and close date are as sent. A hand-set probability stays until the next stage change. Nothing is written to `stage_changes`.
- **Adding a deal:** writes a stage change row with `from_stage` null ("Added at Qualified"). Probability is as sent, or the usual one. A deal added at won or lost gets today as its close date if none is given.
- **Late deal:** open, close date set, close date < today. A deal with no close date is never late.
- **Overdue follow-up:** has a follow-up date, not done, date < today.
- **Upcoming follow-up:** has a follow-up date, not done, today ≤ date ≤ today + 7.
- **Activity links:** an activity added with a `deal_id` and no `contact_id` gets the deal's current main contact, if it has one. This happens only on add, never on edit. The links are then stored and never follow later changes to the deal's main contact.
- **Won and Lost on the board:** a won or lost deal shows when its close date is between today − 90 days and today + 365 days. One with no close date doesn't show on the board; it's still in Deals.
- **Last 12 months**, everywhere it's used (charts, funnel, seed), means the 12 calendar months ending with this one: from the 1st of the month 11 months ago to today.
- **Funnel (furthest stage):** a deal's furthest stage is the highest stage, in the order new to won, among the `to_stage` values in its stage changes, ignoring `lost`. A deal counts at every stage from new up to its furthest. So a deal that went back from proposal to qualified still counts at proposal, and a deal lost from negotiation counts up to negotiation. If a deal has no stage changes (it shouldn't happen), use its current stage, or `new` if it's lost.

#### 2.3.4 API

All routes are under `/api`, take and return JSON, and use cents for money and the formats in 2.3.1 for dates. Field names are snake_case. Lists return every row (at most a few hundred); searching and sorting happen in the browser.

**Errors**

- 422 for a failed check: `{"errors": {"<field>": "<message from 2.3.2>"}}`, one message per field.
  - `schemas.py` has `MESSAGES[record][field] = (first, second)` from 2.3.2.
  - A handler for `RequestValidationError` maps each error to a field by the last string in its `loc`. Errors of type `string_too_long`, `less_than_equal`, `greater_than_equal` and similar range errors get the second message; every other error type gets the first. Validators we write raise `ValueError` with the exact message, and the handler uses it as is.
  - Checks that span fields are done in the route, not in Pydantic model validators (those report on `body`, not a field). They call `field_error`: "at least one of contact and deal" reports on `contact_id`.
  - Checks that need the database (an `organization_id` that doesn't exist) call `field_error(field, message)`, which raises an `ApiValidationError` that the same handler turns into the same shape.
- **PATCH** changes only the fields present in the body (Pydantic's `model_fields_set`). A field sent as `null` is cleared; sending `null` for a required field is a 422 with its first message. On an activity, after applying the patch, at least one of contact and deal must still be set, and `done` becomes false if there's no follow-up date.
- 404: `{"message": "Deal 12 doesn't exist"}`.
- 409 for a blocked delete: `{"message": "...", "blocking": [Blocking]}`.

**Shapes** (fields beyond the table columns are computed)

```
Organization      { id, name, website, industry, notes, created_at, updated_at }
OrganizationRow   Organization + { contact_count, open_deal_count, open_value_cents }
Contact           { id, name, email, phone, job_title, organization_id, status, created_at, updated_at }
ContactRow        Contact + { organization_name }
Deal              { id, name, organization_id, main_contact_id, stage, value_cents, probability,
                    close_date, position, created_at, updated_at }
DealRow           Deal + { organization_name, main_contact_name, expected_cents, late }
Activity          { id, type, contact_id, deal_id, description, occurred_at, follow_up_date, done,
                    contact_name, deal_name, overdue }
StageChange       { id, deal_id, deal_name, from_stage, to_stage, changed_at }
TimelineItem      { kind: "activity", activity: Activity, at } | { kind: "stage_change", stage_change: StageChange, at }
Blocking          { deal_id, deal_name, deal_organization_name, contact_id, contact_name }
DeleteCheck       { blocked: false, deletes: { contacts, deals, activities, stage_changes },
                    keeps: { activities } }           // every count present, 0 when it doesn't apply
                  | { blocked: true, message, blocking: [Blocking] }
```

`at` is the activity's `occurred_at` or the stage change's `changed_at`. Timelines are sorted by `at` newest first. On a tie, stage changes come before activities, then by id newest first within the same kind.

**Routes**

| Route | Body | Reply |
|---|---|---|
| `GET /health` | | `{ok: true}` |
| `GET /organizations/industries` | | `[string]`, distinct, sorted, for the form's suggestions. Declare it before `/organizations/{id}`, or FastAPI matches "industries" as an id and answers 422 |
| `GET /organizations` | | `[OrganizationRow]` |
| `POST /organizations` | name, website, industry, notes | 201 `Organization` |
| `GET /organizations/{id}` | | `Organization + { contacts: [ContactRow], deals: [DealRow] }` |
| `PATCH /organizations/{id}` | any fields | `Organization` |
| `GET /organizations/{id}/delete-check` | | `DeleteCheck` |
| `DELETE /organizations/{id}` | | 204, or 409 |
| `GET /contacts` | | `[ContactRow]` |
| `POST /contacts` | Contact fields | 201 `ContactRow` |
| `GET /contacts/{id}` | | `ContactRow + { deals: [DealRow], timeline: [TimelineItem] }` |
| `PATCH /contacts/{id}` | any fields | `ContactRow` |
| `GET /contacts/{id}/delete-check`, `DELETE /contacts/{id}` | | as for organizations |
| `GET /deals` | | `[DealRow]` |
| `POST /deals` | Deal fields except position | 201 `DealRow + { offer_customer }`. Goes to the top of its column |
| `GET /deals/{id}` | | `DealRow + { timeline: [TimelineItem] }` |
| `PATCH /deals/{id}` | any fields except position | `DealRow + { offer_customer: Contact \| null }` |
| `POST /deals/{id}/move` | `{stage, index}` | `DealRow + { offer_customer }` |
| `GET /deals/{id}/delete-check`, `DELETE /deals/{id}` | | as above |
| `POST /activities` | Activity fields | 201 `Activity` |
| `PATCH /activities/{id}` | any fields | `Activity` |
| `DELETE /activities/{id}` | | 204 |
| `GET /dashboard` | | `Dashboard` (2.7) |
| `GET /pipeline` | | `Pipeline` (2.6) |

- `offer_customer` is the main contact when the request added the deal at won or moved it into won, and that contact's status isn't `customer`; otherwise null. The frontend shows the offer from it (2.5.7). Accepting it is an ordinary `PATCH /contacts/{id}` with `{status: "customer"}`.
- A contact's timeline holds the activities linked to the contact, and the stage changes of the deals they're currently main contact on. A deal's timeline holds its activities and its stage changes.
- `PATCH` with `stage` equal to the current stage is not a stage change.

#### 2.3.5 Deletes

Each delete runs in the request's single transaction. `delete-check` and `DELETE` call the same function, so the dialog's counts are what happens. "Outside the organization" means a contact or deal that doesn't belong to it, including a contact with no organization. For a contact, only `deletes.activities` and `keeps.activities` can be non-zero; for a deal, `deletes.activities`, `deletes.stage_changes` and `keeps.activities`.

- **Organization.** Blocked when any of its contacts is main contact on a deal whose organization is a different one; `blocking` lists each such deal with the contact. Otherwise, in this order: for each activity linked to one of its deals and to a contact outside the organization, set `deal_id` null and keep it; for each activity linked to one of its contacts and to a deal outside the organization, set `contact_id` null and keep it; delete every other activity linked to its contacts or deals; delete its deals' stage changes; delete its deals; delete its contacts; delete the organization; renumber every stage that lost a deal. `keeps.activities` counts the activities kept. (The second keep case is the open decision in 3.1.)
- **Contact.** Blocked when the contact is main contact on any deal; `blocking` lists those deals. Otherwise: activities linked to the contact and a deal get `contact_id` null and stay; activities linked only to the contact are deleted; then the contact.
- **Deal.** Never blocked. Activities linked to the deal and a contact get `deal_id` null and stay; activities linked only to the deal are deleted; its stage changes are deleted; then the deal; then the rest of its column is renumbered.
- **Activity.** Deletes only the activity. Stage changes can't be deleted through the API.

#### 2.3.6 Positions and moves

Each stage's deals have positions 0, 1, 2 … with no gaps.

- **Add** (any route): the deal goes to position 0 of its stage, and the others in that stage move down one.
- **Stage change through `PATCH`:** the deal goes to position 0 of the new stage; the old stage is renumbered.
- **`POST /deals/{id}/move {stage, index}`:** `index` counts the cards the board shows in that column, without the moving deal. For open stages that's every deal in the stage. For won and lost it's the deals that show on the board (2.3.3), and after the stage change has set the close date. Build the column as: shown deals in position order, then hidden deals in position order; take out the moving deal; insert it at `min(index, number of shown deals)`; renumber the whole column from 0. If the stage changed, renumber the old column too and apply the stage change rules. `index` below 0 is a 422.
- A move to the same stage and the same place still returns 200 and writes nothing.

#### 2.3.7 Shared test cases

Both suites read these files: pytest with `json.load`, Vitest with a JSON import. Dates are relative to the case's `today`.

`testdata/rule-cases.json`:

```json
{
  "today": "2026-12-09",
  "late": [ { "stage": "proposal", "close_date": "2026-12-08", "expected": true },
            { "stage": "proposal", "close_date": "2026-12-09", "expected": false },
            { "stage": "won", "close_date": "2026-11-01", "expected": false },
            { "stage": "new", "close_date": null, "expected": false } ],
  "overdue":  [ { "follow_up_date": "2026-12-08", "done": false, "expected": true } ],
  "upcoming": [ { "follow_up_date": "2026-12-16", "done": false, "expected": true },
                { "follow_up_date": "2026-12-17", "done": false, "expected": false } ],
  "expected_cents": [ { "value_cents": 1999, "probability": 25, "expected": 500 } ]
}
```

`testdata/move-cases.json` is a list of cases. Deals carry only the fields the move needs (`id`, `value_cents`, `probability`, `close_date`); a test adds dummy names and the other `DealRow` fields.

```json
[ {
  "name": "proposal to negotiation, middle",
  "today": "2026-12-09",
  "before": {
    "shown":  { "proposal":    [ { "id": 1, "value_cents": 100000, "probability": 50, "close_date": "2027-01-10" } ],
                "negotiation": [ { "id": 2, "value_cents": 200000, "probability": 75, "close_date": "2027-02-01" },
                                 { "id": 3, "value_cents": 300000, "probability": 75, "close_date": "2027-02-02" } ] },
    "hidden": { "won": [], "lost": [] }
  },
  "move":   { "deal_id": 1, "stage": "negotiation", "index": 1 },
  "after":  { "shown": { "proposal": [], "negotiation": [2, 1, 3] }, "hidden": { "won": [], "lost": [] } },
  "deal_after": { "probability": 75, "close_date": "2027-01-10" },
  "totals_after": {
    "open_value_cents": 600000, "open_expected_cents": 450000, "open_count": 3,
    "columns": { "new": [0, 0, 0, 0], "qualified": [0, 0, 0, 0], "proposal": [0, 0, 0, 0],
                 "negotiation": [3, 600000, 450000, 0], "won": [0, 0, 0, 0], "lost": [0, 0, 0, 0] }
  }
} ]
```

- `shown` lists the cards on the board in order, per stage; stages left out are empty. `hidden` lists won and lost deals the board doesn't show (closed more than 90 days ago, or with no close date), in position order.
- Each `columns` entry is `[count, value_cents, expected_cents, hidden_count]` for that column after the move, and every stage is listed.
- **Backend:** insert `before` into the database (shown then hidden, in order, as positions 0, 1, 2 …), call the move route, and check the database's order for `shown` and `hidden`, the deal, and `GET /pipeline` against `totals_after`.
- **Frontend:** build a `Pipeline` from `before.shown`, with each column's `hidden_count` set to the length of its `hidden` list, run `applyMove`, and check `after.shown`, the deal and `totals_after`. It ignores the `hidden` ids, which it never sees.
- Write at least these cases: to the top, middle and end of another column; up and down within a column; into an empty column; into won (close date becomes today, probability 100) with an older won deal hidden; from won back to proposal; index past the end.

Steps for this phase:

1. `db.py`, `clock.py`, `rules.py`, `schemas.py` and the 422 handler.
2. Organization, contact and deal list, add, get and edit routes.
3. Stage changes, probability and close date on add and edit.
4. `positions.py` and `POST /deals/{id}/move`, with `testdata/move-cases.json` written first (2.3.7).
5. Activity routes with the link rule; timelines.
6. `deletes.py`, delete-check and delete routes.

Done when every backend test listed for these files in section 4 passes.

### Phase 3: Sample data

#### 2.4 Sample data

`backend/app/seed.py` has `reset(engine, today, size="normal")`. It creates `data/` and the tables if they're missing, then deletes every row from every table in one transaction (stage changes and activities first, then deals, contacts, organizations) and inserts the new data. It never deletes the database file, because Windows won't let it while the app has the file open. Random choices use `random.Random(20261209)`, so the same today always gives the same data. All dates are worked out from today.

Write the names and descriptions as fixed lists in the file. They're invented; check none is a real, well-known company.

- **Organizations, 25,** across 7 industries: Financial services 4, Healthcare 4, Retail 4, Manufacturing 4, Logistics 3, Education 3, Professional services 3. Examples in the mockups' style: Ostrander Capital, Brightwater Health, Halvorsen Freight, Larkspur Academy, Meridale Manufacturing, Pellham Insurance, Corvane Retail Group, Copperline Bank, Saltmarsh Energy, Veloria Retail, Alder & Finch, Northgate Foods, Kestrel Logistics, Thornbury College, Fenwick & Doyle, Ridgeway Labs. Each has a website on a made-up `.example` domain, and about half have notes.
- **Contacts, 80:** 30 lead, 20 qualified, 30 customer. 4 have no organization. Every organization has 2 to 5. Names from mixed first and last name lists; job titles that fit (Head of Finance, IT Director, Operations Manager, Procurement Lead and so on); email `first.last@<org domain>`; phone in a UK or US format; some fields left empty.
- **Deals, 80**, values from US$5,000 to US$250,000 in round hundreds, named like software products and services (Platform licence, Reporting add-on, Fleet analytics, Data warehouse setup).
  - **Won, 40.** Close dates spread over the last 12 calendar months including this one: from the oldest month, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5. This month's are dated from the 1st to today (if today is the 1st, all on today). Values scale up by about 4% a month so revenue grows over the year. Their main contacts are customers.
  - **Lost, 15.** Close dates spread over the last 12 months, lost from new 3, qualified 4, proposal 5, negotiation 3.
  - **Open, 25:** new 7, qualified 6, proposal 7, negotiation 5. Close dates 5 to 120 days ahead, except 4 late ones (one in each open stage) 3 to 20 days before today.
  - Every deal has a main contact from its own organization, except 2 with none. Won deals' main contacts are customers. At least 3 open deals have a lead as main contact, so the customer offer has something to offer.
  - Within each column, positions follow close date (soonest first) for open stages and newest close date first for won and lost.
- **Invariants the tests check:** the counts above; no main contact from another organization (tests that need one, such as a blocked organization delete, create it through the API); every won deal's contact is a customer; the stage history rules below.
- **Stage history** for every deal: an "Added at" row at `created_at`, mostly at new, about a fifth at qualified. Then one row per step forward to its current stage, spaced 3 to 20 days apart. Lost deals get a last move from the stage they were lost from to lost. Closed deals' last change is on their close date at a working-hours time. Open deals' history ends at least a day before today. Two open deals moved back one stage at some point.
- **Activities, about 250:** 2 to 5 per deal, linked to the deal and its main contact, dated through the deal's life, plus about 40 linked only to a contact (mostly leads). A mix of notes, calls and emails with descriptions a salesperson would write ("Agreed the licence count. Legal review next week."). Times between 08:30 and 18:00.
  - Follow-ups: 5 overdue (1 to 10 days before today, not done), 6 upcoming (today to today + 7, not done, at least one today), 4 later (8 to 30 days ahead), 12 done in the past.
- **`size="large"`** adds generated records until there are 100 organizations, 300 contacts, 200 deals and 1,000 activities, for the performance tests.
- **Start-up:** if the database file didn't exist before `create_all`, call `reset`. An existing file, even an empty one, is left alone.
- **Command:** `python -m backend.app.seed [--size large]` resets the file at `ACCOUNTABLE_DB`. The app picks up the new data on the next page load, because the frontend reloads on navigation and the backend reads the file on every request.
- **The mockups' figures are illustrative.** They came from a different sample set (they show 81 deals at New, for example). The app must match the mockups' layout and look, not their numbers.

Done when `test_seed.py` passes and seeding twice on the same day gives identical rows.

### Phase 4: Dashboard and pipeline API

#### 2.6 `GET /pipeline`

```
Pipeline {
  open_value_cents, open_expected_cents, open_count,            // open deals only
  columns: [ {
    stage, count, value_cents, expected_cents,                  // for the cards shown
    cards: [ DealRow ],                                         // in position order
    hidden_count                                                // won/lost not shown (0 for open)
  } ]                                                           // six, new to lost
}
```

#### 2.7 `GET /dashboard`

"Last 12 months" means the 12 calendar months ending with this one.

```
Dashboard {
  today,
  open:      { value_cents, expected_cents, count },
  won_month: { value_cents, count },                 // won, close date in this calendar month
  follow_ups_due: { overdue, upcoming },
  ribbon:    [ { stage, value_cents, count, expected_cents } ],      // the four open stages
  months:    [ { month: "2026-01", won_value_cents, won_count, lost_count } ],   // 12, oldest first
  funnel:    [ { stage, value_cents, count, carried_pct } ],         // new to won
  follow_ups: [ Activity ],              // overdue oldest first, then upcoming soonest first
  recent:    [ TimelineItem ]            // 10 newest activities and stage changes together
}
```

- Months are by close date. Won deals with no close date aren't counted in months or `won_month`.
- The funnel counts deals created in the last 12 months. `carried_pct` is the stage's value as a whole percent of the stage before (null for new, and null when the stage before is 0).
- Follow-ups have no limit; the panel scrolls.

Steps:

1. `pipeline.py` and `dashboard.py`, using `rules.py`.
2. A test dataset in `conftest.py` with known answers for every figure.
3. Timing test against `--size large`.

Done when `test_pipeline.py`, `test_dashboard.py` and `test_performance.py` pass.

### Phase 5: Frontend foundation

Before styling, load the brand skill (`.kiro/skills/brand/SKILL.md`, summarised in 2.5.2) and look at the two mockup screenshots.

#### 2.5.1 Set-up

Dependencies, at the major versions that were npm's `latest` tags when this plan was written (2026-12-09); install the latest stable release of each and let the lockfile pin it, and record in `docs/STATUS.md` any that had to fall back: `react` and `react-dom` 19, `react-router` 8, `@tanstack/react-query` 5, `@tanstack/react-table` 9, `recharts` 3, `@dnd-kit/core` 6 and `@dnd-kit/sortable` 10, `radix-ui` 1, `react-hook-form` 7, `zod` 4, `@hookform/resolvers`, `date-fns` 4, `lucide-react`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`. Dev: `vite` 8, `@vitejs/plugin-react`, `typescript`, `vitest` 5, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`. Several of these majors are newer than most engineers know (React Router 8, TanStack Table 9, Vite 8, Vitest 5, Zod 4), so read each one's current docs before using its API.

`vite.config.ts`:

- `server.port` 5173 and `strictPort: true`, so a busy port fails with a clear message instead of moving.
- `server.proxy['/api']` to `http://127.0.0.1:${API_PORT ?? 8000}`.
- `server.open: process.env.ACCOUNTABLE_OPEN !== '0'`.

Fonts: import `@fontsource/instrument-sans/400.css`, `500.css`, `600.css`, `@fontsource/instrument-serif/400-italic.css`, `@fontsource/jetbrains-mono/400.css`, `500.css` in `main.tsx`.

TanStack Query defaults: `staleTime: 0`, `refetchOnWindowFocus: true`, `retry: 3` with a 500 ms delay for queries (covers the backend starting a moment after the browser opens), no retry for mutations. After any mutation, invalidate every query whose key starts with the resource it touched and also `dashboard` and `pipeline`, so every screen agrees. Query keys: `['organizations']`, `['organization', id]`, `['contacts']`, `['contact', id]`, `['deals']`, `['deal', id]`, `['dashboard']`, `['pipeline']`, `['industries']`.

The fetch wrapper throws an `ApiError` with `status`, `message` and `errors`. A network failure shows the message "Can't reach Accountable. Check it's still running in the terminal."

#### 2.5.2 Look

**Fonts:** Instrument Sans for everything except the two below. Page titles 28px semibold, section titles 18px semibold, body and table text 14px, labels 12px. Instrument Serif italic only for the sidebar tagline, "Every customer, every deal." JetBrains Mono for money, percentages, counts, dates in tables and on cards, and chart axes. Numbers in tables are right-aligned.

**Colors and surfaces** (as CSS variables in `tokens.css`):

| Use | Value |
|---|---|
| Page background | `#F0F4F5` |
| Panels and dialogs | white, radius 18px, no border, shadow `0 1px 3px rgba(7,59,76,0.08)` |
| Cards, column headers, inputs | radius 14px |
| Text | Midnight `#073B4C`; secondary text Midnight at 65% |
| Primary button | Midnight, white text, fully rounded |
| Secondary button | white, Midnight text, fully rounded |
| Danger button | `#C63A5C`, white text |
| Links and focus rings | `#0E789A` |
| Late and overdue | text `#C63A5C`; badge and date tile background `#EF476F` at 12% |
| Table row hover | `#F0F4F5`; rows 48px high |
| Gridlines | Midnight at 8% |

Brand colors and the darker shade for small text and small shapes on white (each at least 4.5:1):

| Name | Brand | Small text |
|---|---|---|
| Sea Green | `#06D6A0` | `#037E5E` |
| Marigold | `#FFC145` | `#8C6A25` |
| Coral | `#F78C6B` | `#A35C46` |
| Cerulean | `#118AB2` | `#0E789A` |
| Raspberry | `#EF476F` | `#C63A5C` |
| Midnight | `#073B4C` | |
| Lost grey | `#9DB0B6` | |

**Stages:**

| Stage | Solid block (ribbon, funnel, column header) | Badge (and probability pill) |
|---|---|---|
| New | Sea Green, Midnight text | Sea Green at 20%, `#037E5E` text |
| Qualified | Marigold, Midnight text | Marigold at 25%, `#8C6A25` text |
| Proposal | Coral, Midnight text | Coral at 20%, `#A35C46` text |
| Negotiation | `#0E789A`, white text | Cerulean at 15%, `#0E789A` text |
| Won | Midnight, white text | Midnight, white text |
| Lost | `#9DB0B6`, Midnight text | grey at 25%, Midnight text |

Contact status badges: Lead uses the Marigold badge, Qualified the Cerulean badge, Customer the Sea Green badge. Raspberry is only for late and overdue.

**Avoid:** a border along one edge of a panel, a line across the top of the page, and any gradient other than the fill under the revenue line. No dark mode.

#### 2.5.3 Words

- Plain business English, short labels, no exclamation marks.
- Money: `US$12,500` in tables and figures; `US$12.5k` and `US$1.2M` on charts, cards, the ribbon and column headers (one decimal, dropped when it's `.0`); under US$1,000 always in full. Cents only in forms.
- Dates `9 Dec 2026`; times `14:30`; in recent activity and timelines "Today 14:30", "Yesterday 16:10", or `7 Dec 2026 10:05`. The dashboard subtitle is the full date, "Wednesday 9 December 2026".
- Buttons say what they do: "Add deal", "Log activity", "Delete organization", "Save", "Cancel".
- Errors say what's wrong and what to do (messages in 2.3.2). Empty states say what's missing and offer the action: "No activities yet" with "Log activity".

#### 2.5.4 Layout

- A sidebar 224px wide, a white panel 16px in from the top, left and bottom page edges. At the top, the logo (a ring split into the four open stage colors, with "Accountable" beside it) and the tagline under it. Then Dashboard, Pipeline, Deals, Contacts, Organizations with Lucide icons `LayoutDashboard`, `Columns3`, `DollarSign`, `Users`, `Building2`. Menu text Midnight at 65%; the current page is a Sea Green block with Midnight text.
- The main area: a row with the page title (and subtitle) on the left and the page's main buttons on the right, then the content, 24px between panels.
- Record pages: two columns, details on the left at 360px, linked records and the timeline on the right.
- Forms open in a 520px dialog. Required fields say "Required" by the label. Errors show under the field in `#C63A5C`.
- Messages after an action (saved, deleted, move refused, the customer offer) appear at the bottom right: 4 seconds, or 10 seconds for the customer offer, with a close button.
- Designed for 1440×900; must work at 1280×800.

#### 2.5.5 Shared behavior

- **`DataTable`** (TanStack Table): props are the rows, column definitions, which columns search covers, the record name for messages, and the add, edit and delete callbacks.
  - Search box filters as you type, ignoring case, across the listed columns.
  - Clicking a heading sorts ascending, then descending; an arrow shows the current sort. Text sorts case-insensitively with `localeCompare`; numbers and dates sort by value; empty values go last either way. Default sort: name ascending.
  - Search (`q`), sort (`sort`, `dir`) and filter (`status` or `stage`) live in the URL query string, updated with `replace` so typing doesn't add history entries. The input keeps its own state so typing isn't interrupted.
  - Each row ends with a `RowMenu` (Radix Dropdown Menu) with Edit and Delete. Clicking anywhere else on the row opens the record's page. The name cell is a real link, so the row is reachable by keyboard.
  - When nothing matches: `No deals match "acme"` and a "Clear search" button.
  - The Add button is in the page header, opens the form dialog, and saving closes the dialog, adds the row and shows "Deal added".
- **`ConfirmDelete`** (Radix Alert Dialog): loads `delete-check` when it opens. Not blocked: title "Delete {name}?", a sentence of what goes with it with counts ("This also deletes 3 contacts, 2 deals and 14 activities. 1 activity stays on another organization's deal."), Cancel and a danger button "Delete organization". Blocked: the `message`, a list of the blocking deals as links (with the contact for organizations), and only a Close button. After a delete from a record page, go to its table.
- **Dialogs** each have a title and a description (Radix warns in the console without one, and console warnings fail the e2e tests).
- **Forms** use React Hook Form with Zod schemas that mirror 2.3.2. Server 422 errors are put on their fields with `setError`. Money is typed as dollars (`12,500` or `12500.50`), parsed as a string to cents with no floating point; the field shows it back formatted with two decimals.
- **Dates in the browser:** parse `YYYY-MM-DD` and date-times only with date-fns `parseISO`, which reads them as local time. Never `new Date('2026-12-09')`, which is UTC and lands on the wrong day west of UTC. Today is `startOfDay(new Date())`. Rules compare `YYYY-MM-DD` strings or calendar days, never timestamps.

#### Steps

1. Tokens, global styles, fonts, `Layout`, `Sidebar`, `Logo`, `PageHeader`, routes for every page (empty pages for now), `NotFound`.
2. `lib/` and its tests, including the shared `testdata/rule-cases.json`.
3. `api/` client, types and hooks.
4. `DataTable`, `Dialog`, `ConfirmDelete`, `Badge`s, `Money`, `DateText`, `Toaster` (Radix Toast), `Field`, `EmptyState`.

Done when the `lib/` and component tests pass and every route renders inside the layout with no console errors.

### Phase 6: Pipeline board

#### 2.5.6 Pipeline (`/pipeline`)

As in `pipeline.png`.

- Header row: title "Pipeline" with subtitle "Drag a card to change its stage or its place"; a small panel with Open value and Expected revenue (open deals only); a search box ("Search deals", filters cards by deal or organization name); Add deal.
- Six columns from New to Lost. The four open columns share the width equally; Won and Lost are about 85% as wide. All six fit at 1280px; below that the board scrolls sideways.
- Column header: a solid block in the stage color with the stage name, the card count on the right, the value in large JetBrains Mono, and "US$14.8k expected" under it. Won and Lost say "Last 90 days" instead of the expected line.
- Open columns have an "Add deal" button under the header. It opens the deal form with that stage chosen; the new card appears at the top.
- Won and Lost end with a note: "Closed before 10 Sep: see Deals" (the date is today − 90 days), linking to `/deals?stage=won` or `lost`. When `hidden_count` isn't zero, it says "7 more are in Deals" instead, since hidden deals include ones with no close date.
- Cards: white, radius 14px. First line: the value in JetBrains Mono and a probability pill in the stage's badge colors. Then the deal name (semibold), the organization, and "Close 20 Feb 2027" (open) or "Closed 8 Dec" (won and lost). A late card shows its close date in `#C63A5C` and a "Late" badge.
- Clicking a card opens the deal's page.

**Drag and drop** with dnd-kit:

- One `DndContext` with `PointerSensor` (activation distance 5px, so a click still opens the card) and `KeyboardSensor` with `sortableKeyboardCoordinates`. One `SortableContext` per column with `verticalListSortingStrategy`, and each column is also a droppable so empty columns accept cards.
- `onDragOver` moves the card between columns in local state, so the dashed outline ("Drop to move here") shows where it'll land. A `DragOverlay` shows the card tilted 2° with a deeper shadow.
- Keyboard: focus a card, Space picks it up, arrow keys move it, Space drops it, Escape cancels. Write the screen reader announcements with deal and stage names.
- On drop, work out the `index` the API expects. With no search, it's the card's place in the shown column. With a search active, place it just after the full-column position of the visible card above it, or just before the visible card below it if it's at the top.

**Drag state.** When a drag starts, `Board` copies the columns from the query cache into local state and renders from that until the drag ends, so a refetch can't move cards under the pointer. On drop or cancel it clears the local state and renders from the cache again.

**Instant totals and rollback** (`useMoveDeal`):

1. On drop, call `queryClient.cancelQueries({queryKey: ['pipeline']})` so a refetch already on its way can't overwrite the move, then `queryClient.setQueryData(['pipeline'], board => applyMove(board, dealId, stage, index, today))`. `applyMove` in `lib/board.ts` is a pure function: it moves the card, applies the probability and close date rules, and recomputes every column's figures and the board's. It's tested against `testdata/move-cases.json`, the same cases as the backend.
2. Then `mutate({dealId, stage, index})`. All moves share the mutation `scope: {id: 'pipeline-move'}`, so TanStack Query sends them one at a time in order.
3. On error: show "Couldn't move {deal}: {message}" and invalidate `['pipeline']`, so the board reloads from the server and the card goes back. Moves still waiting in the queue were worked out from the refused state, so they're dropped: `useMoveDeal` keeps a counter that goes up on each error, each move records the counter when it's queued, and a move whose counter is out of date returns without calling the server and without a message. The reload puts those cards back too.
4. When no moves are left pending, invalidate `pipeline`, `deals`, `deal`, `dashboard`.
5. If the reply has `offer_customer`, show the offer (2.5.7).

#### 2.5.7 Deal form and the customer offer

- Deal form fields: name, organization (required), main contact, stage, value, probability, close date. Main contact lists the chosen organization's contacts first under that organization's name, then everyone else under "Other contacts". Changing the stage fills in its usual probability; the user can change it before saving. Opened from an organization's page, the organization is filled in; opened from a column, the stage is.
- **Customer offer:** after any save or move that returns `offer_customer`, show a 10-second message: "{deal} is won. Make {name} a customer?" with a "Make {name} a customer" button and a close button. Clicking it sends `PATCH /contacts/{id} {status: "customer"}` and shows "{name} is now a customer". Nothing changes without the click.

#### Steps

1. `GET /pipeline` hook, `Board`, `Column`, `DealCard` with the look above.
2. `DealForm` (needed for Add deal), `Toaster` offer message.
3. Drag and drop, keyboard moves, `applyMove`, `useMoveDeal`.

Done when the pipeline unit tests and the pipeline e2e tests in section 4 pass, including a drag at 1280×800.

### Phase 7: Tables, record pages and timelines

#### 2.5.8 Screens

**Organizations, `/organizations`.** Columns: Name, Industry, Website (link, opens in a new tab), Contacts (count), Open deals (count), Open pipeline (money). Search covers name, industry and website. Add organization.

**Organization page, `/organizations/:id`.** Header: name, Edit, Delete. Left: website, industry, notes, added date. Right: Contacts panel (name, job title, status badge) with "Add contact", and Deals panel (name, stage badge, value, close date with Late) with "Add deal". Both forms come pre-filled with the organization.

**Contacts, `/contacts`.** Columns: Name, Organization, Job title, Email, Phone, Status. Search covers name, organization, job title, email and phone. Above the table, filter tabs All, Lead, Qualified, Customer, each with its count of all contacts (counts ignore the search). Add contact.

**Contact page, `/contacts/:id`.** Header: name, status badge, Edit, Delete. Left: organization as a link, job title, email (`mailto:` link), phone. Right: "Deals" they're main contact on, then the timeline.

**Deals, `/deals`.** Columns: Name, Organization, Main contact, Stage (badge), Value, Probability, Expected revenue, Close date. Search covers name, organization and main contact. Filter tabs: All, Open, New, Qualified, Proposal, Negotiation, Won, Lost, Late, each with its count. In the URL they're `stage=open`, `stage=new` … `stage=lost`, `stage=late`, and no `stage` for All. A late deal's close date is in `#C63A5C` with a "Late" badge. Add deal.

**Deal page, `/deals/:id`.** Header: name, stage badge, Edit, Delete. Left: organization and main contact as links, value, probability, expected revenue, close date (with Late), and a `StageControl`: a row of six stage buttons in their badge colors, the current one solid. Clicking another stage sends `PATCH {stage}`, which applies the same rules as a drag and may bring the customer offer. Right: the timeline.

**Timeline** (contact and deal pages): a "Log activity" button and the items, newest first. Activity items: type icon (Lucide `StickyNote`, `Phone`, `Mail`), when, description, and if there's a follow-up, "Follow up 12 Dec 2026" with a Done checkbox (overdue in `#C63A5C`), and a menu with Edit and Delete. Stage change items: a short line, "Added at New" or "Moved from Proposal to Negotiation", with an arrow icon (a check for won, a cross for lost) and no menu. Empty: "No activities yet" with "Log activity".

**Activity form:** type (three toggle buttons), contact, deal, description, when (date and time, default now), follow-up date, and Done (only shown when there's a follow-up date). From a deal page: deal fixed, contact filled with the main contact. From a contact page: contact fixed, deal is a choice among the deals they're main contact on, or none. From the dashboard: both free, and at least one required.

**Deleting from a record page** uses the same `ConfirmDelete`, and blocked cases link to the blocking deals.

**A record that doesn't exist** (404): "This deal doesn't exist. It may have been deleted." with a link to Deals.

#### Steps

1. Organizations table, form and page.
2. Contacts table with status tabs, form and page.
3. Deals table with stage tabs, page with `StageControl`.
4. `Timeline` and `ActivityForm`.
5. Delete from tables and pages.

Done when the unit tests and the tables, delete, timeline and URL e2e tests pass.

### Phase 8: Dashboard

#### 2.5.9 Dashboard (`/`)

As in `dashboard.png`. Header: "Dashboard", the full date as subtitle, and buttons "Log activity" (secondary) and "Add deal" (primary).

1. **Top panel**, full width. Left: "Open pipeline", the value at 40px JetBrains Mono, "25 open deals". Next: "Expected revenue", value, "Value times probability of close". Right: "Won this month", value, "2 deals"; "Follow-ups due", "4 / 6" with the overdue figure in `#C63A5C`, "Overdue / next 7 days". Under them the **stage ribbon**: one solid block per open stage, `flex-grow` by value with a 120px minimum so labels fit, showing the stage and value (`US$148k`); under each block, "7 deals, US$14.8k expected". Clicking a block opens `/pipeline`.
2. Two half-width panels:
   - **Revenue won**: Recharts `AreaChart`, Sea Green line and a Sea Green fill fading from 30% to 0%, months as `Jan` … `Dec` on the x axis in JetBrains Mono 12px. This month is still in progress, so draw two series: a solid one with the filled area from the first month to last month, and a dashed line with no fill from last month to this month. Label this month's point "So far" and the highest month with its value. Subtitle: "Last 12 months. US$860,200 in total".
   - **Sales funnel**: Recharts `FunnelChart` with the five bands New to Won in their solid stage colors, stage names inside. Beside each band, in HTML: the value, the deal count, and "92% carried on". Subtitle: "Deals added in the last 12 months".
3. Three third-width panels:
   - **Deals won and lost**: Recharts `BarChart`, won in Sea Green and lost in grey side by side for the same 12 months, with a small legend.
   - **Follow-ups**: two chips in the header, "4 overdue" (Raspberry) and "6 this week", that filter the list (click again to clear). Each row: a date tile (day number and month, Raspberry when overdue), the description, and the contact and deal it's for, linking to them. A checkbox marks it done (`PATCH {done: true}`); it leaves the list. Empty: "No follow-ups due".
   - **Recent activity**: the 10 items, each with an icon, the text, the contact or deal it's for as a link, and "Today 11:20". "See all" isn't needed; omit it.
4. Every figure links to the screen behind it: open pipeline and expected revenue to `/pipeline`, won this month to `/deals?stage=won`, follow-ups due to the follow-ups panel, chart titles to `/deals`.
5. Charts sit in `ResponsiveContainer`s inside boxes with a fixed height (260px), so Recharts never measures zero width and never warns.

Done when the dashboard e2e test passes and a screenshot at 1440×900 has the same layout as `dashboard.png`.

### Phase 9: Full check and sign-off

1. From a clean clone: `npm install`, `npm test`.
2. `npm run seed -- --size large` on a copy and check every screen feels instant.
3. The sign-off (intent success criterion 8): a person uses the app in Chrome as a salesperson would, through every section and every action in this plan, checks each screen by eye against this plan and the mockups, and sees no console errors. Note what was checked in `docs/STATUS.md`.
4. Write the final setup and run instructions in `docs/STATUS.md`: install Node.js LTS and uv, the PowerShell note, `npm install` once, then `npm run dev`; `npm run seed` to reset; `npm test`.

#### 2.8 E2E set-up

`playwright.config.ts`:

- `use: { channel: 'chrome', baseURL: 'http://localhost:5174', viewport: { width: 1440, height: 900 } }`, `workers: 1`, `fullyParallel: false`, `retries: 0`.
- `webServer`, two entries:
  - Backend: `uv run python -m backend.app.seed && uv run uvicorn --factory backend.app.main:create_app --port 8001`, `env: { ACCOUNTABLE_DB: 'data/e2e.db' }`, `url: 'http://127.0.0.1:8001/api/health'`, `reuseExistingServer: false`.
  - Frontend: `npm run dev -w frontend -- --port 5174`, `env: { API_PORT: '8001', ACCOUNTABLE_OPEN: '0' }`, `url: 'http://localhost:5174'`.
- `e2e/fixtures.ts` extends Playwright's `test` with:
  - an option `seedSize`, default `"normal"`, which a spec changes with `test.use({ seedSize: 'large' })`;
  - an automatic fixture that, before each test, runs the seed against `data/e2e.db` with that size (`execFileSync('uv', ['run', 'python', '-m', 'backend.app.seed', '--size', seedSize], { env: { ...process.env, ACCOUNTABLE_DB: 'data/e2e.db' } })`);
  - a listener that fails the test on any `pageerror`, any `console.error` and any `console.warn`, except messages in an `ALLOWED_CONSOLE` list in the same file. The list starts empty, and each entry needs a comment saying why it can't be fixed.
- E2E tests find the records they use through the API (for example, "an open deal whose main contact is a lead") or create them, never by hard-coded names, so the seed's lists can change.
- The backend tests use a temp file through `create_app(tmp_path / "test.db")`, and `conftest.py` refuses to run if `ACCOUNTABLE_DB` points at `data/accountable.db`.
- `restart.spec.ts` starts its own backend with the virtualenv's Python directly (`.venv/Scripts/python.exe` on Windows, `.venv/bin/python` elsewhere, `-m uvicorn --factory backend.app.main:create_app --port 8002`), not through `uv run`, so stopping it stops the server. On Windows it stops it with `taskkill /pid <pid> /T /F`.

---

## 3. Risks

### 3.1 What this could break

| What | How | Guard |
|---|---|---|
| The user's own data | `npm run seed` wipes `data/accountable.db`. A test pointed at the wrong file would do the same | The seed prints the file it reset. pytest uses a temp file and refuses the default path. E2E uses `data/e2e.db` set in the config, never the default |
| Other projects on this computer | Upgrading Node.js from 22 to 24+ changes it for every project | Ask the user before installing (phase 0) |
| The user's shell | `npm` fails in PowerShell on this computer because script running is off | Document Command Prompt or `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`; change the policy only with the user's agreement |
| Other local apps | Ports 5173, 8000 (dev), 5174 and 8001 (tests) may be in use | `strictPort` and uvicorn both fail with the port in the message; ports are set in one place each |
| The repo | `.gitignore` gains `data/`. Root `package.json`, `pyproject.toml` and `.venv/` appear at the root next to the course folders | Nothing in `course/` or `community_contributions/` is touched. `README.md` is left alone |
| Later work | No migrations tool, so a schema change later means a reseed (data loss) unless a migration is written by hand | Accepted for the MVP; the Supabase move will need migrations anyway |
| Data in another organization | Deleting an organization could remove history on another organization's deal | **Open decision.** Default: an activity that links one of its contacts to another organization's deal stays on that deal with no contact. The spec's R4.1 reads as deleting it. Confirm with the user before phase 2 step 6; only `deletes.py` and its tests change either way |

### 3.2 The riskiest step

Moving a deal on the board (phase 2 step 4 and phase 6 step 3). It's where the most rules meet in one action: stage change, probability, close date, stage history, positions in two columns, Won and Lost showing only 90 days, a search that hides cards, totals that must change before the server replies, and a rollback that must undo exactly the refused move even when several moves are queued. It's also the hardest to test, since drag-and-drop in a browser test can be flaky. A mistake here quietly corrupts card order or totals, and the user sees the board disagree with the deals list.

How the plan contains it:

- The backend's `positions.py` is built and tested in phase 2, before any UI.
- The frontend's `applyMove` and the backend share `testdata/move-cases.json`, so the instant update and the server's answer can't disagree.
- Moves are sent one at a time through one mutation scope, and a refused move reloads the board from the server rather than restoring a snapshot, which would be wrong with several moves in flight.
- The board is built right after the foundation (phase 6), so problems with dnd-kit show up early.
- E2E tests drag in small mouse steps and wait for the reply, and the keyboard path is tested too.

### 3.3 Other risks

| Risk | What we do |
|---|---|
| The first `uv sync` needs the internet to download Python 3.12 | Documented as part of the one-time setup |
| Date-only strings read as UTC put late and overdue a day off west of UTC | `parseISO` only. `lib/dates.test.ts` sets `process.env.TZ` to `America/Los_Angeles`, then `Asia/Tokyo`, inside the test (Node applies a changed `TZ` straight away), so no shell syntax is needed |
| Tests that depend on today break on the 1st of a month or at year end | Backend tests fix today with `ACCOUNTABLE_TODAY` and include cases on the 1st and on 31 December. E2E tests use the real date and compare the page with `/api/dashboard`, not fixed numbers. The seed handles today being the 1st |
| Library warnings fail e2e tests | Fixed at the source: fixed chart heights, a description on every dialog, stable React keys |
| The browser opens before the backend is ready | Queries retry 3 times, 500 ms apart |
| Library majors newer than the builder knows (React Router 8, TanStack Table 9, Vite 8, Vitest 5, Zod 4) | Read the current docs for each before writing against it |
| Recharts' funnel may not look like the mockup's | Use `FunnelChart` with labels in HTML beside it. If the shape can't match, note it in STATUS and ask before drawing it another way |
| SQLite locked while the seed runs and the app is open | WAL mode and a 5-second busy timeout |
| Performance with the full dataset (half a second per screen) | Lists come back whole and filter in the browser; the dashboard is one query set on indexed columns; timing tests in both suites |

### 3.4 Decided against

| Option | Why not |
|---|---|
| `ON DELETE CASCADE` in the database | What happens to an activity depends on its other link; cascades can't express "keep it if it's also linked elsewhere" |
| Deleting the database file to reset it | Windows won't delete a file the running backend has open |
| A test-only "reset" API route | A destructive route in the app is a risk if anyone ever exposes it. The seed command does the same job from outside |
| Restoring a snapshot when a move is refused | Wrong when several moves are queued; reloading from the server is always right |
| Fractional or text-based ordering keys for cards | Renumbering a column of at most a few dozen cards is simple and keeps positions readable |
| Server-side search, sorting and paging | At a few hundred rows, filtering in the browser is instant and simpler |
| An ORM (SQLAlchemy models) or raw SQL | The stack asks for SQLAlchemy Core with no raw SQL |
| A migrations tool (Alembic) | The schema is new and the data can be reseeded; worth adding with Supabase |
| Faker for sample data | Its company names can match real businesses, and its output changes between versions. Fixed lists and a fixed random seed are predictable |
| Tailwind or a component kit (MUI, shadcn) | CSS Modules and Radix primitives keep the brand look exact without fighting a theme |
| Redux or Zustand | TanStack Query holds the server data; the little local state fits in components |
| `react-beautiful-dnd` | Deprecated. dnd-kit is maintained and has keyboard support |
| Playwright's bundled Chromium | The stack asks for the installed Chrome |
| Faking the clock in the browser for e2e tests | The backend would still use the real date and the two would disagree |
| Changing a contact to customer by itself when a deal is won | Decided in the spec: the app offers it and the user clicks |
| Showing every won and lost deal on the board | The columns would grow without end; 90 days with a link to Deals |
| Storing times in UTC | Everything runs on one computer and the rules are about local dates; UTC would only add conversions |
| Staying on Node.js 22 | Vite 8 would run on it, but the stack asks for 24 or later and the user chose to upgrade |
| Running later queued moves after one is refused | Their drop places were worked out from a board the server never had, so they could land cards in the wrong place |

---

## 4. Proof

`npm test` runs the three suites in order and fails if any test fails. Tests say which part of this plan they check. The suites use their own databases and never touch `data/accountable.db`.

### 4.1 Backend unit tests (pytest, `backend/tests/`)

Today is fixed at Wednesday 9 December 2026 unless a test says otherwise.

**`test_rules.py`**
- Every case in `testdata/rule-cases.json`: late (open with close date yesterday is late; today isn't; no date isn't; won with a past date isn't), overdue (yesterday is, today isn't, done isn't), upcoming (today and today + 7 are; today + 8 isn't), expected revenue rounding
- Usual probability for each stage; open stages
- Furthest stage: straight path, a deal moved back, a deal lost from proposal, a deal added at qualified

**`test_organizations.py`**
- Add, list with contact count, open deal count and open value, get with contacts and deals, edit
- Blank and 201-character names refused with the 2.3.2 message; text trimmed; blank optional text stored as null
- Website, industry and notes limits; industries list is distinct and sorted
- Unknown id gives 404

**`test_contacts.py`**
- Add with and without an organization; status defaults to lead; unknown organization refused
- Bad email refused with its message; any phone format up to 50 characters accepted
- Get returns organization name, deals as main contact, and a timeline that includes those deals' stage changes, newest first

**`test_deals.py`**
- Add needs name, organization and value; stage defaults to new and probability to 10
- `value_cents` of -1, 100,000,000,001, `12.5`, `12.0` and `"1200"` refused (money, probability and id fields are `StrictInt`)
- Add writes "Added at" and goes to position 0, others move down
- Stage change through PATCH resets probability, writes "Moved from", goes to the top of the new column, renumbers the old one
- A hand-set probability survives an edit that keeps the stage
- To won or lost sets close date to today; back to an open stage keeps it
- PATCH with the same stage writes no stage change
- Won returns `offer_customer` for a non-customer contact, null for a customer or no contact
- List has names, expected revenue and the late flag
- A main contact from another organization is accepted
- Changing the main contact leaves past activities' links as they were

**`test_move.py`**
- Every case in `testdata/move-cases.json`
- Between columns at the top, middle and end; both columns renumbered with no gaps
- Within a column, up and down; no stage change written; probability kept
- Index past the end puts the card last; negative index or unknown stage gives 422
- Into won among shown cards, with older won deals kept after them
- Same stage and place writes nothing

**`test_activities.py`**
- From a deal with a main contact, linked to both; from a deal without one, only the deal
- Neither contact nor deal refused; description required and limited
- Edit, mark done, delete; done forced false with no follow-up date
- Overdue flag in replies

**`test_delete.py`**
- Organization: check counts match what the delete removes; delete removes contacts, deals, their activities and stage changes
- Organization blocked by a contact who is main contact on another organization's deal: 409 with the deal and contact; nothing deleted
- Organization delete keeps an activity linked to one of its deals and an outside contact, with no deal
- Organization delete keeps an activity linked to one of its contacts and an outside deal, with no contact (default in 3.1)
- Contact blocked while main contact on any deal: 409 lists the deals
- Contact delete removes contact-only activities and keeps deal-linked ones with no contact
- Deal delete removes stage changes and deal-only activities, keeps contact-linked ones with no deal, renumbers the column
- A failure part way (forced with a patched function) leaves every row in place
- `stage_changes` can't be deleted through the API (no route)

**`test_dashboard.py`** (known dataset in `conftest.py`)
- Open value, expected revenue and count; won this month value and count; overdue and upcoming counts
- 12 months oldest first, including months with nothing; won value, won count, lost count by close date
- Funnel values, counts and carried percentages; a deal created 13 months ago left out; a lost deal counted up to its furthest stage
- Ribbon values, counts and expected revenue
- Follow-ups ordered overdue oldest first then upcoming soonest first; done and later ones left out
- Recent: 10 items, activities and stage changes mixed, newest first
- Moving a deal to won raises won this month and lowers the open pipeline
- With today on 1 January and on 31 December, months and won this month are right

**`test_pipeline.py`**
- Six columns in order, cards in position order, column and board figures; board figures are open deals only
- Won and lost show only close dates in the last 90 days; figures and `hidden_count` match

**`test_seed.py`**
- Counts: 25 organizations in 7 industries; 80 contacts with 30, 20, 30 by status and 4 without an organization; 40 won, 15 lost, 25 open across all four open stages, 4 late; 5 overdue, 6 upcoming, 12 done follow-ups; about 250 activities
- Every month of the last 12 has a win; revenue in the last 3 months is higher than in the first 3
- Every deal's stage history starts with "Added at" and ends at its current stage; lost deals come from all four open stages
- Same today gives identical rows; another today shifts the dates
- Works with today on the 1st of a month
- Reset while another connection is open succeeds and replaces everything
- A missing file is created and seeded on start; an existing file isn't

**`test_performance.py`**
- With `size="large"`, every list, `/dashboard` and `/pipeline` replies in under 200 ms

### 4.2 Frontend unit tests (Vitest, `frontend/src/`)

- `lib/money.test.ts`: `US$12,500`, `US$12.5k`, `US$12k`, `US$1.2M`, `US$950`, zero; dollars text to cents and back with no rounding errors (`0.1 + 0.2` style cases)
- `lib/dates.test.ts`: `9 Dec 2026`, `14:30`, Today, Yesterday, full dashboard date; a date-only string stays on its day with `process.env.TZ` set to `America/Los_Angeles` and to `Asia/Tokyo`
- `lib/rules.test.ts`: every case in `testdata/rule-cases.json`
- `lib/stages.test.ts`: order, labels, usual probabilities, colors
- `lib/board.test.ts`: `applyMove` gives the expected columns and figures for every case in `testdata/move-cases.json`
- `components/DataTable.test.tsx`: search ignores case and covers only the listed columns; sort toggles with an arrow; empty values last; empty state text and Clear search; row click opens the page but the menu doesn't
- `components/DataTable.url.test.tsx`: search, sort and filter read from and written to the URL with `replace`
- `components/ConfirmDelete.test.tsx`: wording with counts and kept activities; blocked version lists links and has only Close
- `components/OrganizationForm.test.tsx`, `ContactForm.test.tsx`: required name, limits and email messages; server 422 errors appear under fields
- `components/DealForm.test.tsx`: stage fills the usual probability, which can then be changed; organization's contacts listed first; value required; dollars sent as cents
- `components/ActivityForm.test.tsx`: Done only with a follow-up date; from a contact, the deal list holds only their deals; at least one link required
- `components/Timeline.test.tsx`: newest first; stage changes have no menu; overdue follow-up shown in Raspberry
- `pages/pipeline/useMoveDeal.test.tsx`: figures change before the reply; a refused move reloads the board and shows the message; two quick moves are sent in order; after a refused move, the move queued behind it isn't sent

### 4.3 End-to-end tests (Playwright with installed Chrome, `e2e/`)

Each test starts from freshly seeded e2e data and fails on any console error.

- `smoke.spec.ts`: `/` shows the dashboard with figures; every section shows sample data (intent criterion 1)
- `organizations.spec.ts`: add, search, sort by each column, edit, open; add a contact and a deal from its page; refresh keeps all of it (criteria 2, 3)
- `contacts.spec.ts`: add a lead; each status tab shows the right rows and counts; search; sort; edit to customer; open and see the organization link and their deals (criteria 2, 3)
- `deals.spec.ts`: add, search, sort, edit; Open and Late tabs; a late deal shows a Raspberry date and Late badge; changing stage on the deal page updates stage and probability in the table; a deal dragged to another column on the pipeline shows its new stage and probability in the table (criteria 2, 4)
- `delete.spec.ts`: delete an organization and its contacts and deals are gone; blocked organization delete names the contact and deal with links; blocked contact delete lists the deals; change the deal's main contact and the delete then works; a deal delete keeps a contact's activity; Cancel deletes nothing (criterion 2)
- `timeline.spec.ts`: log a note, a call and an email, one with a follow-up, on a contact and on a deal; an activity logged on a deal shows on its main contact's timeline; newest first; edit and delete an activity; a stage change appears and has no menu (criterion 5)
- `pipeline-drag.spec.ts`: drag a card to another column; the totals change before the reply arrives (the move route is delayed with `page.route`); `/api/deals` shows the new stage and probability (the Deals table check is in `deals.spec.ts`); drag a card higher and lower in its own column; refresh keeps both places; also at 1280×800 (criterion 4)
- `pipeline-keyboard.spec.ts`: move a card to another column and within a column with Space and arrow keys
- `pipeline-add.spec.ts`: Add deal in Proposal; the card is at the top with 50%; a late card shows the badge (criterion 4)
- `pipeline-refused.spec.ts`: with the move route answering 422, the card goes back and the message appears
- `pipeline-search.spec.ts`: with a search active, drop between two visible cards and refresh; the card sits between them
- `won-offer.spec.ts`: drop a deal with a lead contact on Won; the offer appears; clicking it makes the contact a customer; on another deal, letting the offer close leaves the status as it was (R3.9)
- `dashboard.spec.ts`: every figure matches `/api/dashboard`; line chart, bar chart, funnel and ribbon are on the page; marking a deal won raises Won this month; a new follow-up due tomorrow appears in this week; ticking it removes it; the overdue and this-week chips filter the list; each figure links to its screen (criteria 5, 6, 7)
- `persistence.spec.ts`: an edit survives a refresh; running the seed command while the app runs brings back the sample data on the next load (criterion 2)
- `restart.spec.ts`: starts its own backend on port 8002 with `data/e2e-restart.db`, adds a record through the API, stops and restarts the backend, and finds the record (criterion 2)
- `url-state.spec.ts`: search, sort and filter survive a refresh
- `performance.spec.ts`: with `test.use({ seedSize: 'large' })`, each screen shows its content and a search answers within half a second
- `screenshots.spec.ts`: saves dashboard and pipeline screenshots at 1440×900 and 1280×800 into `test-results/` for the eye check against the mockups. It checks nothing overflows sideways at 1280 except the board

### 4.4 Sign-off

Passing tests is necessary but isn't the sign-off. Phase 9 step 3 is: a person uses the app in Chrome through every section and action, checks each screen by eye against this plan and the mockups, and sees no console errors.
