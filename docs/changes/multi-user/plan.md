# Plan: sign-in, search and a user menu

This plan builds what `intent.md` asks for, as `docs/spec.md` and its area files now describe it. The main files are `docs/specs/accounts.md` (R14), `search.md` (R15), `deployment.md` (R16), `dark-mode.md` (R13), and the changes to `platform.md`, `data.md`, `look.md`, `testing.md` and the record files. Requirement, section and decision numbers below are the spec's.

The work runs in three phases, as the intent's order asks: sign-in and the database, then search, then the user menu. A short phase 0 comes before them, and a finishing phase after. The files are split into parts. Each file belongs to exactly one part, so each part can go to a different agent. A part can work in more than one phase, and the contracts in Order of work say what each part may count on from the others.

New dependencies, as decision 25 allows:

- **`psycopg[binary]`.** The Postgres driver for SQLAlchemy (`postgresql+psycopg://`). Nothing installed can talk to Postgres.
- **`PyJWT[crypto]`.** Checks a token's signature against Supabase's published keys, using its `PyJWKClient`. Its `crypto` extra brings `cryptography`, which the test mode also uses to make its signing key. Checking signatures by hand is easy to get wrong.
- **`tzdata`.** Python's `zoneinfo` needs a time zone database, and Windows has none. `tzdata` is the Python core team's package for that.
- **`python-dotenv`.** It becomes a direct dependency for reading `.env`. It is already installed as part of `uvicorn[standard]`, so nothing new is downloaded.

The frontend gets no new dependency. Sign-in uses `fetch` to Supabase Auth, and the team's time zone uses the browser's `Intl`.

## Files that change

### Part A: backend sign-in and database

Settings, the database on Postgres or SQLite, migrations, the clock, the token check, the test mode, who added and changed each record, `GET /api/config`, and serving the built frontend.

**New files**

| File | What it holds |
|---|---|
| `backend/app/settings.py` | `load_settings()`. Reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `TEAM_TIMEZONE` from the environment, then from `.env` with python-dotenv, without overriding the environment. It stops with a message that names a missing setting and says to set it in `.env` or Render (R16.2). It checks `TEAM_TIMEZONE` with `zoneinfo`. In test mode (`ACCOUNTABLE_TEST_AUTH=1`) it never reads `.env` or `DATABASE_URL`: the database is `ACCOUNTABLE_DB`, or `data/accountable.db`, and it refuses anything that isn't a SQLite file (decision 19). Its messages never include `DATABASE_URL`'s value |
| `backend/app/migrations.py` | The numbered changes to the tables, and `migrate(engine)`. A `schema_migrations` table records each version run and when. Version 1 creates the five tables if `organizations` is missing. Version 2 adds `created_by` and `updated_by` to the four record tables when they're missing. Each version runs in its own transaction and is recorded in the same one, so a failure leaves the database as it was before that version (R16.3). A new database gets the tables in their latest shape and every version marked as run |
| `backend/app/auth.py` | The token check (decision 18, section 2.13). It holds a `TokenKeys` source: `JwksKeys` reads `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` with PyJWT's `PyJWKClient`, keeps the keys for 10 minutes and reads them again for an unknown key ID, while `StaticKeys` holds keys given to it, for the test mode and the unit tests. It also holds `current_person`, a FastAPI dependency. That dependency reads `Authorization: Bearer`, checks the signature, `iss`, `aud` (`authenticated`) and `exp`, and returns the token's `email`. It answers 401 `{"detail": "Sign in to continue"}`, or 503 with the message in section 2.13 when it can't get the keys. `Person` is the route parameter type |
| `backend/app/stand_in_auth.py` | The test mode's stand-in for Supabase Auth, under `/api/test-auth/auth/v1` (section 2.13). It makes an EC P-256 signing key at start, and handles `POST /token?grant_type=password`, `POST /token?grant_type=refresh_token`, `POST /logout` and `GET /.well-known/jwks.json`, with Supabase's reply shapes. The test users are `test@example.com` and `alex@example.com`, both with the password `test-password`. A wrong email or password gets 400, as Supabase answers. Tokens last an hour, as Supabase's do |
| `backend/app/routers/config.py` | `GET /api/config`: `{"supabase_url", "supabase_publishable_key", "team_timezone"}`. In test mode, the Supabase URL is the path `/api/test-auth`, so the browser stays on the page's own address |
| `backend/app/static.py` | Serves `frontend/dist` when it exists. Hashed files under `assets/` are cached for a year, and `index.html` with `no-cache`. Any other address outside `/api` returns `index.html`, and an unknown `/api` path returns JSON 404 (R16.6) |
| `backend/tests/tokens.py` | Test helpers. It makes one EC key pair per test run (a module-level cache, so no test pays for it twice) and signs tokens with chosen email, issuer, audience and expiry, including wrong ones |
| `backend/tests/test_settings.py` | Settings, see Proof |
| `backend/tests/test_migrations.py` | Migrations, see Proof |
| `backend/tests/test_auth.py` | The token check and the open routes, see Proof |
| `backend/tests/test_stand_in_auth.py` | The test mode, see Proof |
| `backend/tests/test_who.py` | Added by and Last changed by, see Proof |
| `backend/tests/test_clock.py` | The team's time zone, see Proof |
| `backend/tests/test_static.py` | Serving the built frontend, see Proof |
| `backend/tests/test_postgres_sql.py` | Compiles every table and every query the routers run against SQLAlchemy's Postgres dialect, with no server, see Proof |

**Changed files**

| File | Change |
|---|---|
| `backend/app/db.py` | `make_engine(url)` takes a SQLite path or a Postgres URL. The pragmas run only on SQLite. Postgres gets `pool_size=3`, `max_overflow=2`, `pool_pre_ping=True` and a 30-minute `pool_recycle`, to suit the free plans and a service that sleeps. `created_by` and `updated_by` (`String(320)`, nullable) are added to `organizations`, `contacts`, `deals` and `activities`. `deals.value_cents` becomes `BigInteger`, because `MAX_VALUE_CENTS` (100,000,000,000) doesn't fit Postgres's 32-bit `INTEGER`. SQLite stores both the same way, so existing files need no migration for it. `create_tables` is replaced by `migrations.migrate` |
| `backend/app/clock.py` | `today()` and `now()` are in `TEAM_TIMEZONE`, read with `zoneinfo` and cached per zone name (R1.6). `ACCOUNTABLE_TODAY` still fixes the date for tests |
| `backend/app/main.py` | `create_app(database=None, settings=None)` loads the settings, makes the engine, runs the migrations, and seeds when the database was new (R2.5). It mounts `/api/health` and `/api/config` without sign-in. Every other API router is mounted with `dependencies=[Depends(current_person)]`, so no route can be added without the check. It mounts the stand-in only in test mode, and `static.py` last. In phase 2 it also mounts `routers.search` |
| `backend/app/seed.py` | It runs on `ACCOUNTABLE_DB`, or `data/accountable.db`, and never reads `DATABASE_URL` (decision 23). It migrates before it resets. It leaves `created_by` and `updated_by` null (R12.8). On Postgres, after inserting rows with fixed IDs, it moves each table's ID sequence past the highest ID with `func.setval` and `func.pg_get_serial_sequence`. Otherwise the next insert would collide with ID 1 |
| `backend/app/schemas.py` | `created_by` and `updated_by` (`str \| None`) on the organization, contact, deal and activity replies. Request models still ignore unknown fields, so a sent `created_by` is dropped (R14.7) |
| `backend/app/queries.py` | The record and list queries return `created_by` and `updated_by` |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each write takes `person: Person`. Adding sets `created_by` and `updated_by`. Editing, a move, marking done and the customer offer's PATCH set `updated_by` (R14.7) |
| `backend/tests/conftest.py` | It clears `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ACCOUNTABLE_TEST_AUTH`, and sets `TEAM_TIMEZONE=Europe/London`, for every test. `app` builds its settings in the test, with `StaticKeys` from `tokens.py`. `client` sends a token for `test@example.com` by default, so the existing tests keep working, and `client_as(email)` gives a client for another person. An autouse guard makes any socket connection outside `127.0.0.1` fail the test, so no test can reach Supabase (success criterion 1). `db_path` uses `migrate` |
| `backend/tests/test_seed.py` | Sample records have null `created_by` and `updated_by`. `seed` ignores `DATABASE_URL` |
| `backend/tests/test_performance.py` | `large_client` sends a token from `tokens.py` |
| `pyproject.toml`, `uv.lock` | `psycopg[binary]`, `PyJWT[crypto]`, `tzdata` and `python-dotenv`. pytest's options add `--durations=10`, so a slow test shows in every run |

**Not changed:** `deletes.py` and `positions.py` never write `updated_by`, which is what R14.7 needs. `test_who.py` checks that they still don't.

### Part S: backend search

| File | New or changed | What it holds |
|---|---|---|
| `backend/app/search.py` | New | `match(names, text)`. It trims the text, finds the names that contain it after `str.casefold()` on both, orders names that start with it first, then the rest, each alphabetically by casefolded name, and returns the first 5 with the total (R15.2, R15.3, decision 21). Pure Python, no database |
| `backend/app/routers/search.py` | New | `GET /api/search?q=`. It reads `id` and `name` from the three tables, with the organization's industry, each contact's organization name, and each deal's organization name and stage. It runs `match` on each list and replies `{"organizations": {"total", "items": [{id, name, industry}]}, "contacts": {"total", "items": [{id, name, organization_name}]}, "deals": {"total", "items": [{id, name, organization_name, stage}]}}`. Text under 2 characters after trimming gives empty groups. Over 200 characters, it answers 422 "Search for 200 characters or fewer" |
| `backend/tests/test_search_match.py` | New | `match`, see Proof |
| `backend/tests/test_search.py` | New | The route, see Proof |

### Part B: frontend sign-in and shell

Loading the config, the session, the sign-in screen, the token on every call, and the layout with the top bar.

**New files**

| File | What it holds |
|---|---|
| `frontend/src/api/config.ts` | `loadConfig()`: one `GET /api/config` before anything else, kept for the page's life |
| `frontend/src/auth/session.ts` | The session (section 2.13). `signIn(email, password)` calls `{supabase_url}/auth/v1/token?grant_type=password` with the `apikey` header. It stores `{access_token, refresh_token, expires_at, email}` in localStorage under `accountable-session`, and `signOut()` calls `/logout` and then removes it. `accessToken()` returns a token with at least 60 seconds left, renewing it first with one shared request at a time. It listens to `storage` events, so a renewal in one tab reaches the others. If a renewal is refused, it reads the storage again before giving up, since another tab may have renewed it. Any other failure signs out. `useSession()` gives `{email} \| null` and re-renders on change |
| `frontend/src/auth/SignedIn.tsx` | Shows the sign-in screen while signed out, and the app once signed in, at the same address (R14.1, R14.4) |
| `frontend/src/pages/SignIn.tsx`, `SignIn.module.css` | The sign-in screen (R14.2, R14.3, section 2.3): its fields, checks, messages and "Signing in" state. A 400 means "That email and password don't match. Check them and try again.", and a network failure means "Can't reach the sign-in service. Check your internet connection and try again." |
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css` | Phase 2: the 48px bar with `TopSearch` at the left. Phase 3: `UserMenu` at the right. No panel, no line (section 2.3) |
| `frontend/src/auth/session.test.ts`, `frontend/src/auth/SignedIn.test.tsx`, `frontend/src/pages/SignIn.test.tsx`, `frontend/src/api/config.test.ts`, `frontend/src/components/TopBar.test.tsx` | See Proof |

**Changed files**

| File | Change |
|---|---|
| `frontend/src/api/client.ts`, `client.test.ts` | Each call sends `Authorization: Bearer {accessToken()}`. A 401 signs out, and so shows the sign-in screen. A 503 shows the backend's message. `NETWORK_MESSAGE` becomes "Can't reach Accountable. Check your internet connection and try again." |
| `frontend/src/api/queryClient.ts`, `queryClient.test.tsx` | Queries reload when the tab comes back into view (R14.12). The cache is cleared on sign-out (R14.5) |
| `frontend/src/main.tsx` | Waits for `loadConfig()`, calls `setTeamZone()` from `lib/dates.ts`, then renders |
| `frontend/src/App.tsx`, `App.test.tsx` | The routes sit inside `SignedIn` |
| `frontend/src/components/Layout.tsx`, `Layout.module.css`, `Layout.test.tsx` | Phase 2: `TopBar` above the page, 24px over the title row |
| `frontend/src/test/utils.tsx` | Renders with a signed-in session for `test@example.com` and the team zone `Europe/London`, unless a test asks otherwise |

### Part W: frontend who and time zone

| File | New or changed | Change |
|---|---|---|
| `frontend/src/lib/dates.ts`, `dates.test.ts` | Changed | `setTeamZone(zone)`. `today()`, `todayISO()` and the default activity time come from the team's zone with `Intl.DateTimeFormat`, not the browser's clock (R1.6). Stored date-times are already team-local wall times, so formatting them doesn't change. "Today" and "Yesterday" compare against the team's today |
| `frontend/src/api/types.ts` | Changed | `created_by: string \| null` and `updated_by: string \| null` on `Organization`, `Contact`, `Deal` and `Activity` |
| `frontend/src/components/AddedBy.tsx`, `AddedBy.module.css`, `AddedBy.test.tsx` | New | "Added by {email}, {date}" and "Last changed by {email}, {date}", with "Sample data" for null, in 12px secondary text (R14.8, section 2.1) |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` and their tests | Changed | `AddedBy` under the details |
| `frontend/src/components/Timeline.tsx`, `Timeline.test.tsx` | Changed | "Added by {email}" on each activity |

### Part C: frontend search

| File | New or changed | What it holds |
|---|---|---|
| `frontend/src/api/search.ts` | New | `useSearch(text)`. It waits 150ms after the last key and asks only from 2 characters. TanStack Query, keyed on the text, drops a reply for older text (R15.9) |
| `frontend/src/lib/highlight.ts`, `highlight.test.ts` | New | Splits a name into the matching part and the rest, case-folded the same way as the backend, for the semibold match (R15.3) |
| `frontend/src/components/TopSearch.tsx`, `TopSearch.module.css`, `TopSearch.test.tsx` | New | The box and its list (R15.1 to R15.8, section 2.3). It's an ARIA combobox with a listbox: arrows, Enter and Escape. It has group labels, stage badges using the existing `Badge`, the "Show all {count} in {group}" links to the table with `?search=`, and the empty message. Opening a result empties the box. It uses only existing tokens: the menu's, the field's and the row hover |

### Part D: frontend user menu and theme

| File | New or changed | What it holds |
|---|---|---|
| `frontend/src/lib/initials.ts`, `initials.test.ts` | New | The R14.10 rule |
| `frontend/src/components/UserMenu.tsx`, `UserMenu.module.css`, `UserMenu.test.tsx` | New | The initials button and the Radix dropdown menu (R14.9, section 2.3). It has the email, a Theme radio group of Light, Dark and System that keeps the menu open on a choice (R13.1), and Sign out, which calls `signOut()` from `auth/session.ts` |
| `frontend/src/lib/mode.ts`, `mode.test.ts` | Changed | `ThemeChoice = 'light' \| 'dark' \| 'system'`. `readChoice()` and `saveChoice()` handle a missing or unknown value as light and a blocked localStorage (R13.2). `resolveMode(choice, deviceDark)`. `followDevice()` listens to `matchMedia('(prefers-color-scheme: dark)')` while the choice is System, and stops when it isn't (R13.8) |
| `frontend/index.html` | Changed | The inline script also handles `system` with `matchMedia`, so the first paint is right (R13.3) |
| `frontend/src/components/Sidebar.tsx`, `Sidebar.module.css` | Changed | The mode button goes, along with the space kept for it at the bottom |
| `frontend/src/components/ModeToggle.tsx`, `ModeToggle.test.tsx` | Deleted | Replaced by the menu |
| `frontend/src/styles/tokens.css`, `tokens.test.ts` | Changed | `--avatar-bg` (Sea Green) and `--avatar-text` (Midnight) in both modes. `tokens.test.ts` adds that pair at 4.5:1 or more (6.40:1) |

### Part E: commands and deployment

| File | New or changed | What it holds |
|---|---|---|
| `package.json` | Changed | `dev:test` runs `node scripts/dev-test.mjs`. `build` runs `npm run build -w frontend`. `start` runs `uv run uvicorn --factory backend.app.main:create_app --host 0.0.0.0 --port ${PORT:-8000}` through `scripts/start.mjs`, so it works the same on Windows. `dev` stays as it is, since the backend now reads `.env` itself |
| `scripts/dev-test.mjs` | New | Starts the backend with `ACCOUNTABLE_TEST_AUTH=1`, `ACCOUNTABLE_DB=data/accountable.db` and `TEAM_TIMEZONE=Europe/London`, and the frontend, with concurrently (R2.6). It sets the variables in Node, since Windows shells can't set them inline |
| `scripts/start.mjs` | New | Runs uvicorn on `PORT`, or 8000 (R2.7, R16.8) |
| `.env.example` | New | The four settings with no values, and a comment saying `DATABASE_URL` is the session pooler string (section 2.14) |
| `Dockerfile` | New | The two stages in section 2.14: `node:26-slim` runs `npm ci` and `npm run build`, then `python:3.12-slim` with uv from the official `ghcr.io/astral-sh/uv` image runs `uv sync --frozen --no-dev`, copies `backend/` and `frontend/dist`, and runs uvicorn on `$PORT`. It runs as a user without root |
| `.dockerignore` | New | `.env`, `.env.*`, `data/`, `node_modules/`, `.venv/`, `test-results/`, `playwright-report/`, `.git/` |
| `render.yaml` | New | One web service: `runtime: docker`, `plan: free`, `healthCheckPath: /api/health`, and the four settings with `sync: false` (R16.5) |

**Not changed:** `.github/workflows/ci.yml`. CI needs no secrets, since every test makes its own keys and settings. `frontend/vite.config.ts` already proxies `/api`, which covers `/api/test-auth`, and `vite preview` uses the same proxy.

### Part F: end-to-end tests

| File | New or changed | Change |
|---|---|---|
| `playwright.config.ts` | Changed | The backend `webServer` runs with `ACCOUNTABLE_TEST_AUTH=1`, `TEAM_TIMEZONE=Europe/London` and `ACCOUNTABLE_DB`, so `.env` is never read (decision 19). The test user and password are exported for the specs |
| `e2e/fixtures.ts` | Changed | A `signedIn` option, true by default. It signs in once per worker against the stand-in through Node's `fetch`. Before each page loads, it puts that session in localStorage with `page.addInitScript`, and gives `request` an `Authorization` header, so the existing specs run unchanged |
| `e2e/helpers.ts` | Changed | `api()` sends the token |
| `e2e/restart.spec.ts`, `e2e/performance.spec.ts` | Changed | Start or use the backend in test mode, with the token |
| `e2e/dark-mode.spec.ts` | Deleted | Replaced by `menu.spec.ts` |
| `e2e/screenshots.spec.ts` | Changed | Picks the theme through `localStorage` with `light` or `dark` and waits for the top bar, not for the old button. It adds the sign-in screen and the open menu in light mode |
| `e2e/sign-in.spec.ts`, `e2e/who.spec.ts`, `e2e/time-zone.spec.ts`, `e2e/search.spec.ts`, `e2e/menu.spec.ts` | New | See Proof |

### Part G: documents

| File | Change |
|---|---|
| `docs/STATUS.md` | The setup with `.env`, `npm run dev`, `dev:test`, `build` and `start`, deploying to Render, the Supabase steps (adding people, the session pooler string, asymmetric signing keys, a paused project), and progress per phase |
| `docs/TECH_STACK.md` | The data is in Postgres on Supabase, sign-in is Supabase Auth, and the app is on Render. Tests stay on SQLite. A note that the one `ALTER TABLE ... ADD COLUMN` in `migrations.py`, built by SQLAlchemy, is the agreed exception to "no raw SQL", alongside the SQLite pragmas |
| `docs/specs/platform.md` | Section 2.8 names `TopSearch`, `TopBar`, `UserMenu`, `AddedBy` and `auth/`. Section 2.9 names `stand_in_auth.py`, `static.py` and `search.py`. It also lists the four new libraries, replacing "named in the plan" |
| `AGENTS.md` | ui-check runs against `npm run dev:test`, signed in as `test@example.com` |
| `.kiro/agents/ui-check.json` | Its prompt says the same, and that it signs in with the test user |

## Order of work

Each phase ends with `npm run check` passing, `docs/STATUS.md` updated by part G, and a commit, such as "Build: phase 1, sign-in and the database". Parts work at the same time within a phase. A part that depends on another works to the contract below, with a fake in its unit tests, until the other part lands.

### Phase 0: before any change

1. Run `npm run check` and record the test counts in `docs/STATUS.md`.
2. Copy `data/accountable.db` to `data/accountable.before-multi-user.db`, since the migrations will change it.
3. By the user, in Supabase:
   - Create the project, and check it uses asymmetric JWT signing keys.
   - Add two people.
   - Copy the session pooler connection string.
   - Fill in `.env` from `.env.example`. Part E writes that file in phase 1, so until then this step uses the four names in R16.1.

   No agent reads `.env` or the keys.

### Phase 1: sign-in and the database

**Contracts** fixed before the parts start:

- **`GET /api/config`** replies `{"supabase_url": str, "supabase_publishable_key": str, "team_timezone": str}`.
- **Sign-in routes:** the stand-in answers as Supabase Auth does.
  - The password grant takes `{email, password}`, and the refresh grant takes `{refresh_token}`, both with an `apikey` header.
  - A successful grant replies 200 with `{access_token, token_type: "bearer", expires_in, expires_at, refresh_token, user: {id, email}}`.
  - Wrong credentials, or a used refresh token, get 400.
  - `/logout` takes a Bearer token and replies 204.
- **Tokens** carry `iss = {supabase_url}/auth/v1`, `aud = "authenticated"`, `email`, `sub` and `exp`.
- **Errors:** a route without a valid token gets 401 `{"detail": "Sign in to continue"}`.
- **Who:** organization, contact, deal and activity replies have `created_by` and `updated_by`, each a string or null.
- **Shared frontend functions:** `lib/dates.ts` exports `setTeamZone(zone: string)`. `auth/session.ts` exports `signIn`, `signOut`, `accessToken` and `useSession`.

**Work by part:**

1. **A:**
   - `settings.py`, `clock.py` and `db.py`, including `BigInteger` and the engine for both databases.
   - `migrations.py`, then `seed.py` and `main.py`.
   - `auth.py`, `stand_in_auth.py` and `routers/config.py`.
   - The `person` on the four routers, with `schemas.py` and `queries.py`.
   - `static.py`.
   - `conftest.py` first, so the existing tests keep passing with a token, then the new tests.
   - The dependencies in `pyproject.toml` and `uv.lock`.
2. **B:** `config.ts`, `session.ts`, `SignedIn.tsx`, `SignIn.tsx`, `client.ts`, `queryClient.ts`, `main.tsx`, `App.tsx` and `test/utils.tsx`. There's no top bar yet, and no sign-out button, which comes with the menu in phase 3.
3. **W:** `dates.ts` with the team's zone, `types.ts`, `AddedBy` on the three record pages and the timeline.
4. **E:** `.env.example`, `dev-test.mjs`, `start.mjs`, the `package.json` scripts, `Dockerfile`, `.dockerignore` and `render.yaml`.
5. **F:** the config, fixtures and helpers first, so the existing specs pass signed in, then `sign-in.spec.ts`, `who.spec.ts` and `time-zone.spec.ts`.
6. **By hand, against Supabase:**
   - `npm run build`, then `npm start`.
   - Sign in as each of the two people, add a record as one and change it as the other.
   - Check the sample data loaded on the empty Supabase database.
   - Check that a second record added after the sample data gets a new ID, which shows the ID sequences moved.
   - `docker build .` once, if Docker is installed.

### Phase 2: search

**Contract:** `GET /api/search?q=` replies with the shape in part S.

1. **S:** `search.py`, `routers/search.py` and their tests.
2. **A:** mounts `routers.search` in `main.py`, behind the sign-in check.
3. **C:** `api/search.ts`, `highlight.ts` and `TopSearch`.
4. **B:** `TopBar` with `TopSearch`, and `Layout` with the top bar.
5. **F:** `search.spec.ts`. The screenshots now include the top bar.

### Phase 3: the user menu

**Contract:** `UserMenu` takes no props. It reads `useSession()` and calls `signOut()`.

1. **D:** `initials.ts`, `mode.ts` with System, `index.html`, `UserMenu`, the avatar tokens, then the mode button removed from `Sidebar` and `ModeToggle` deleted, in that order, so the theme can always be changed.
2. **B:** `TopBar` with `UserMenu` at the right.
3. **F:** `menu.spec.ts`, `dark-mode.spec.ts` deleted, and the new screenshots.

### Phase 4: finish

1. **G:** every file in part G.
2. **By hand:**
   - The user deploys to Render, as agreed: connect the repo in Render from `render.yaml` and enter the four settings in Render's dashboard. No agent gets a Render key. Part G writes these steps in `docs/STATUS.md` first.
   - An agent then checks the onrender.com address: it signs in, a reload on `/deals/{id}` opens that deal, and `/api/organizations` without a token answers 401.
3. **Sign-off (section 2.11):** on `npm run build` and `npm start` against Supabase, in light and dark mode, recorded in `docs/STATUS.md`.
4. **Review:** against `docs/REVIEW.md`, then the fixes, then `docs/IMPROVE.md`, as `AGENTS.md` says, before the merge.

## Risks

| Risk | What could go wrong | What this plan does about it |
|---|---|---|
| Postgres bugs the tests can't see | The tests run only on SQLite, so a query or a type that works there can fail on Supabase. Three are known: `value_cents` overflows 32-bit `INTEGER`, the seed's fixed IDs leave the ID sequences at 1, and text order can differ by collation | `BigInteger` and the sequence fix in part A. `test_postgres_sql.py` compiles every table and query with the Postgres dialect. Names are never sorted by the database: the tables sort in the browser and search sorts in Python. Phase 1 ends with a run against Supabase by hand |
| One SQL string for adding a column | SQLAlchemy Core has no construct for `ALTER TABLE ... ADD COLUMN`, and `docs/TECH_STACK.md` asks for no raw SQL. Decision 25 turned down Alembic | Agreed with the user: migration 2 builds the statement from SQLAlchemy's compiled `CreateColumn`, so the column's type comes from the table definition, and both databases accept the same statement. It's the only SQL string apart from the pragmas, with a comment saying why. `docs/TECH_STACK.md` gets a short note about this exception (part G). `test_migrations.py` runs it on SQLite, and `test_postgres_sql.py` compiles it for Postgres |
| The test mode reaching production | A stand-in that signs anyone in would be a back door | It's on only with `ACCOUNTABLE_TEST_AUTH=1`. It refuses a database that isn't a SQLite file. `render.yaml` and the `Dockerfile` never set it, and its routes aren't mounted without it. Unit tests cover each of these |
| A test reaching Supabase | A test reads `.env`, connects to the team's database or calls Supabase, so `npm run check` depends on the network and could change real data | Test mode never reads `.env`. `conftest.py` clears the settings and blocks outside connections. The e2e backend runs in test mode. CI has no `.env` at all, and its result shows the tests don't need one. Before the change is called done, `npm run check` is run once with `.env` filled in and once without (success criterion 1) |
| Renewing the session | Supabase rotates refresh tokens. Two tabs renewing at once can sign one of them out, and a renewal that fails silently leaves calls failing with 401 | One renewal at a time per tab. A `storage` listener shares a renewal between tabs. A refused renewal reads the storage again before signing out. Unit tests cover two tabs with fake storage events. A 401 always ends at the sign-in screen, never in a broken page |
| Supabase's signing keys | If the project still uses the old shared secret, its tokens can't be checked with public keys, and nobody can sign in | Phase 0 checks the project's keys. A token signed with an unknown key or algorithm is logged once, with the key ID and algorithm but no token, so the cause is easy to find |
| Render and Supabase limits | Render's free service sleeps after 15 minutes and can take about a minute to wake. Supabase's direct connection needs IPv6, and a free project pauses after a week unused | `DATABASE_URL` is the session pooler string, as `.env.example` says. The pool is small, with `pool_pre_ping`. `docs/STATUS.md` explains the sleep and the pause. The half-second limit (R1.5) is measured locally |
| Time zone edge cases | Windows has no time zone database. On the night clocks go back, an hour repeats, and a time in it is ambiguous. The browser reads stored wall times in its own zone, so a time that doesn't exist where the browser is could shift by an hour | `tzdata`. Stored times stay as wall times and are shown as written, as decision 24 accepts. `time-zone.spec.ts` runs the browser in `Pacific/Auckland` while the team is in `Europe/London`, and `test_clock.py` checks either side of midnight |
| Unit tests over a second | Making keys, running migrations or waiting out the search delay could push a test past the limit | EC keys are made once per run in `tokens.py`. Migrations run on small temporary files. Frontend tests use fake timers for the 150ms delay. Part A adds `--durations=10` to pytest's options in `pyproject.toml`, part B checks Vitest's report, and anything near a second is fixed |
| Every existing test failing at once | When the token check lands, every API call without a token gets 401 | `conftest.py` and `e2e/fixtures.ts` sign in by default, and land in the same phase as the check. Phase 1 isn't done until every existing test passes unchanged, apart from the files listed in part A and part F |
| Data from one person showing for the next | After signing out, another person on the same browser sees the cached pages | `queryClient.clear()` on sign-out, with a unit test |
| Leaking secrets | `.env` or `DATABASE_URL` reaching the repo, a log or the image | `.env` is ignored by git and kept out of the image by `.dockerignore`. Settings messages name the setting, never its value. gitleaks runs in `npm run check` and in CI. The test password and users are made up and documented as such |

## Proof

The success criteria in `intent.md` are covered as follows:

1. **`npm run check` passes and never touches Supabase.** Proved by the whole suite. The socket guard and the test-mode backend keep it off the network, and the check runs once with `.env` filled in and once without.
2. **Signed out, everything refuses, and signed in, everything works as before.** `test_auth.py` and `sign-in.spec.ts` prove the first half. The existing tests passing unchanged prove the second.
3. **Every record shows who added it.** `test_who.py`, `AddedBy.test.tsx` and `who.spec.ts`.
4. **Search finds records by part of a name.** `test_search_match.py`, `test_search.py` and `search.spec.ts`.
5. **The theme is remembered, and System follows the device.** `mode.test.ts` and `menu.spec.ts`.
6. **The built app runs as Render runs it.** By hand, in phases 1 and 4.

### Unit tests (pytest)

Every test runs in under a second.

| File | Proves |
|---|---|
| `test_settings.py` | Each missing setting stops the start with a message naming it, and the message never includes `DATABASE_URL`'s value. A wrong `TEAM_TIMEZONE` is refused. The environment wins over `.env`. Test mode ignores `.env` and `DATABASE_URL`, and refuses a Postgres URL in `ACCOUNTABLE_DB` (R16.1, R16.2, decision 19) |
| `test_migrations.py` | An empty file gets every table in its latest shape, with every version recorded. A file from before this change, built with the old table definitions, gains `created_by` and `updated_by` and keeps every row. Running twice changes nothing. A version that fails leaves the file as it was before that version (R16.3) |
| `test_auth.py` | Every route in `app.routes` under `/api`, except `/health` and `/config`, answers 401 without a token. That list comes from the app, so a new route can't miss the check. A token that is malformed, expired, signed by another key, from another issuer, for another audience or without an email is refused. A good one is accepted. The JWKS source keeps keys for 10 minutes and fetches again for an unknown key ID, tested with a fake fetch. With no keys and no connection, the reply is 503 (R14.6, decision 18) |
| `test_stand_in_auth.py` | A password grant for each test user gives a token that `auth.py` accepts. A wrong password gets 400. A refresh gives a new token, and logout answers 204. Without test mode, `/api/test-auth/...` answers 404 (decision 19) |
| `test_who.py` | Adding each kind of record sets both people from the token, and a `created_by` in the body is ignored. An edit by `alex@example.com` changes only `updated_by`. A move sets the moved deal's `updated_by`, but not the other cards renumbered in either column. Marking done and the customer offer's PATCH set `updated_by`. Deleting a contact leaves `updated_by` unchanged on the activities that lose it (R14.7) |
| `test_clock.py` | With the server's clock just past midnight UTC, `today()` in `America/Los_Angeles` is still the day before, and in `Pacific/Auckland` it's already the next day. `ACCOUNTABLE_TODAY` still wins (R1.6) |
| `test_static.py` | With a small fake `dist`, `/` and `/deals/12` return `index.html` with `no-cache`, and a hashed asset is cached for a year. `/api/nope` returns JSON 404. Without `dist`, the API still works (R16.6) |
| `test_postgres_sql.py` | Every table's `CREATE TABLE`, migration 2's statements, and every select, insert, update and delete the routers, `queries.py`, `deletes.py` and `positions.py` build all compile with the Postgres dialect. `value_cents` compiles to `BIGINT`. No server is needed |
| `test_seed.py` (changed) | Sample records have null `created_by` and `updated_by` (R12.8). The seed ignores `DATABASE_URL`. The ID-sequence step only runs for Postgres |
| `test_search_match.py` | Case is ignored, including `é` against `É` and `ß` against `SS`. Surrounding spaces are trimmed. Names starting with the text come first, then alphabetical order. At most 5 come back, with the true total. Fewer than 2 characters gives nothing (R15.2, R15.3) |
| `test_search.py` | The reply's three groups and their extra fields. A deal shows its organization's name and stage. 201 characters gets 422 with the message. Without a token, 401 (R15) |
| Every existing file | Passes unchanged, signed in through `conftest.py` |

### Unit tests (Vitest)

Every test runs in under a second, with fake timers where there's a delay.

| File | Proves |
|---|---|
| `api/config.test.ts` | The config is fetched once and kept |
| `auth/session.test.ts` | Signing in stores the session and sends the `apikey`. A 400 means wrong credentials. A token near expiry is renewed once, even with three calls waiting. A renewal in another tab, through a fake `storage` event, is picked up without a second request. A refused renewal checks storage before signing out. Signing out calls `/logout` and removes the session (R14.4, R14.5) |
| `auth/SignedIn.test.tsx` | Signed out, any route shows the sign-in screen. After signing in, the route asked for shows (R14.1) |
| `pages/SignIn.test.tsx` | "Enter your email" and "Enter your password". The wrong-credentials and network messages. "Signing in" while the button is disabled. The R14.2 note. No sign-up or reset link (R14.2, R14.3) |
| `api/client.test.ts` (changed) | Every call sends the token. A 401 signs out. A 503 shows the backend's message. The new network message |
| `api/queryClient.test.tsx` (changed) | Reload when the tab is shown again. The cache is cleared on sign-out |
| `lib/dates.test.ts` (changed) | With the team in `Europe/London` and a fake clock at 23:30 UTC on a day in British Summer Time, `todayISO()` is the next day. The default activity time is the team's now. "Today" and "Yesterday" follow the team's date (R1.6) |
| `components/AddedBy.test.tsx` | Both lines with email and date, and "Sample data" for null (R14.8) |
| Record page and `Timeline` tests (changed) | The "Added by" lines show on each page and activity |
| `components/TopBar.test.tsx` | The search at the left and the menu at the right. The top bar isn't on the sign-in screen |
| `lib/highlight.test.ts` | The match is found in any case and position, including accented letters |
| `components/TopSearch.test.tsx` | Nothing is asked under 2 characters. One request after typing stops. Groups appear in order and empty groups are hidden. The extra line and stage badge. "Show all" links to the table with the search. Arrows, Enter and Escape. Opening a result empties the box. The no-results message. A slow reply for old text doesn't replace a newer one. Combobox roles (R15.1 to R15.9) |
| `lib/initials.test.ts` | `sam@acme.com` gives SA, `sam.lee@`, `sam_lee@`, `sam-lee@` and `sam+lee@` give SL, `s@` gives S, and the result is in capitals (R14.10) |
| `components/UserMenu.test.tsx` | The initials and the email. Light, Dark and System, with the check on the current one. Choosing one applies it and keeps the menu open. Sign out calls `signOut`. Keyboard opening, moving and Escape (R14.9, R13.1) |
| `lib/mode.test.ts` (changed) | `light`, `dark` and `system` are read and saved. A missing or unknown value means light. A blocked localStorage means light, and the choice still works. System follows a fake `matchMedia` change and stops following when Light is chosen (R13.2, R13.8) |
| `styles/tokens.test.ts` (changed) | The avatar pair is at least 4.5:1 in both modes |
| Every other existing file | Passes, rendered signed in by `test/utils.tsx` |

### End-to-end tests (Playwright)

Every test starts on a freshly seeded `data/e2e.db`, with the backend in test mode.

| File | Proves |
|---|---|
| `sign-in.spec.ts` | Signed out, `/deals` shows the sign-in screen, and after signing in as `test@example.com` the Deals table opens. A wrong password shows its message. The page logs the 400, which the test lists as expected. A reload stays signed in. Removing the session in another tab and acting in this one shows the sign-in screen. A direct `fetch` to an API route without a token gets 401 (R14.1 to R14.6) |
| `who.spec.ts` | `test@example.com` adds an organization and logs an activity. `alex@example.com` signs in and edits the organization, and its page shows both people. The timeline shows "Added by test@example.com". A sample organization shows "Sample data" (R14.7, R14.8, R12.8) |
| `time-zone.spec.ts` | The browser runs in `Pacific/Auckland` while the team's zone is `Europe/London`. The dashboard's date and the late badges match the backend's today, not the browser's (R1.6) |
| `search.spec.ts` | Typing part of an organization's, a contact's and a deal's name, in another case, shows each in its group. Opening each opens its page. Arrows and Enter work. "Show all" opens the table with the search. A search with no match shows the message. The table and pipeline search boxes still filter their own rows (R15) |
| `menu.spec.ts` | The initials show. Dark is chosen and kept after a reload. With `page.emulateMedia({ colorScheme: 'dark' })` and then `'light'`, System follows without a reload. After choosing Light and reloading, light mode shows with no dark first paint. Sign out shows the sign-in screen, and signing in as the other user keeps the theme (R13.1 to R13.8, R14.5, R14.9) |
| `screenshots.spec.ts` (changed) | The dashboard and pipeline in both modes with the top bar, and the sign-in screen and the open menu in light mode, saved for the eye check |
| Every other existing spec | Passes unchanged, signed in by `fixtures.ts`, with no new console errors |

### By hand

- **Phase 1, then again in phase 4:** `npm run build` and `npm start` with `.env`, signed in as two real Supabase people: who added and changed each record, sample data on the empty database, new IDs after the sample data (success criterion 6).
- **Phase 4:** the user's Render deploy, then the 401, reload and sign-in checks at the onrender.com address.
- **`npm run check`:** run once with `.env` filled in and once with it renamed (success criterion 1).
- **Sign-off (section 2.11):** in light and dark mode, including the sign-in screen, the top bar, the search results and the menu, recorded in `docs/STATUS.md`.
