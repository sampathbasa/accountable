# Spec: Platform

Part of the Accountable spec. The index is in `docs/spec.md`. Who uses it, the commands, the architecture, the libraries and the code layout. The settings and the service on Render are in `docs/specs/deployment.md`.

## Decisions

1. **Node.js version.** `docs/TECH_STACK.md` asks for Node.js 24 or later.
   - **Decision:** use the current Node.js LTS.

2. **The one command needs a one-time setup first.** `npm run dev` can't work until Node.js and uv are installed, `npm install` has run and `.env` has its settings. The first `uv sync` also downloads Python 3.12, which needs an internet connection once.
   - **Decision:** `docs/STATUS.md` documents the setup: install Node.js and uv, run `npm install` once (it runs `uv sync` too), and copy `.env.example` to `.env` and fill in the settings (R16.1). After that, `npm run dev` is the one command. It needs the internet, for Supabase. `npm run dev:test` needs neither the settings nor the internet.

24. **Which time zone "today" is in.** On Render the server runs in UTC, and the team may not. If each computer used its own clock, a deal could be late for one person and on time for another.
    - **Decision:** the whole team shares one time zone, `TEAM_TIMEZONE` (R1.6). Date-times are stored as the team's local time, as text without a zone, as they were before sign-in. Existing data needs no change.
    - **Turned down:** storing UTC and showing each person's own local time, which changes every stored date-time and every rule that uses "today", and lets people disagree on what's late. When a clock goes back an hour in autumn, a time in the repeated hour can't say which of the two it was; for a CRM's activity times that's accepted.

25. **New libraries.** The intent allows a new dependency only when the plan makes the case for one. The change needs a Postgres driver, which nothing already installed provides.
    - **Decision:** add only what the standard library and the installed libraries can't do safely: a Postgres driver for SQLAlchemy, and a library that checks a signed token (a JWT) against published public keys, since checking signatures by hand is easy to get wrong. Migrations, the browser's calls to Supabase Auth and showing times in the team's time zone use what's already there: SQLAlchemy Core, `fetch` and the browser's `Intl`. The plan names the two libraries and their versions.
    - **Turned down:** Supabase's JavaScript client, which brings much more than a password sign-in needs, and a migration tool such as Alembic, since the few changes to the tables can run as numbered steps written with SQLAlchemy Core.

## 1. Requirements

### 1.1 Who and where

- **R1.1** A small team shares one Accountable on the web, each person signed in (section 1.9), in Google Chrome. It answers at its onrender.com address (R16.4).
- **R1.2** Screens are designed for 1440×900 and work down to 1280×800. Light mode is the default, with dark mode and a System choice that follows the device (section 1.8).
- **R1.3** The app needs an internet connection, to reach Supabase for signing in and for the data. The tests and `npm run dev:test` run without one.
- **R1.4** Every change is saved as it's made, with no Save-all button. Changes survive a refresh and a restart, and everyone sees them (R14.12).
- **R1.5** Every screen loads and responds within half a second with 100 organizations, 300 contacts, 200 deals and 1,000 activities. The tests measure it on this computer, against SQLite. On Render, the time to reach Supabase comes on top, and the first request after the service has slept is slower (R16.7).
- **R1.6** "Today" is the date in the team's time zone, `TEAM_TIMEZONE` (decision 24), wherever the server and each person are. Late deals, overdue follow-ups, the dashboard's months, the pipeline's 90 days, the dates set by a move to Won or Lost, the default time for a new activity, and every date and time the app shows all use it, in the backend and in the browser.

### 1.2 Commands

- **R2.1** `npm install` is the one-time setup. It installs the frontend's packages and runs `uv sync` for the backend.
- **R2.2** `npm run dev` starts the backend and the frontend together, against the database and Supabase in `.env`, and opens the dashboard in the default browser. If a setting is missing, it stops and says which (R16.2).
- **R2.3** `npm run seed` deletes all the data in the local `data/accountable.db` and loads the sample data. It never touches the database in `DATABASE_URL` (decision 23). It works whether or not the app is running, and the app shows the new data on the next page load.
- **R2.4** `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests, and fails if any fail. The tests use databases and settings of their own, ignore `.env`, and never reach Supabase or the internet (section 2.10).
- **R2.5** When the database has no tables, the backend creates them (R16.3) and loads the sample data. A database that has its tables is brought up to date and keeps its data. This is how Supabase gets the sample data the first time the app starts on it.
- **R2.6** `npm run dev:test` runs the app as `npm run dev` does, but on `data/accountable.db` with the test sign-in (section 2.13), so it needs no settings and no internet. ui-check uses it, signed in as a test user.
- **R2.7** `npm run build` builds the frontend for production. `npm start` runs the backend serving that build and the API on one port, as Render does (R16.8).

## 2. Design

### 2.4 Architecture

```
Browser ── React app (Vite dev server, port 5173)
   │  │  sign-in, token renewal
   │  └──────────────────────────────► Supabase Auth
   │  /api/* with the token, proxied
   ▼
FastAPI (uvicorn, port 8000) ── checks the token with Supabase's public keys
   │  SQLAlchemy Core
   ▼
Postgres on Supabase   (the tests and dev:test: a SQLite file)
```

- The frontend calls only the backend's JSON API and Supabase Auth. In development, Vite proxies `/api` to the backend, so the browser sees one address. Built, and on Render, FastAPI serves the frontend and the API from one address (R16.4).
- The browser gets the Supabase URL, the publishable key and the team's time zone from `GET /api/config` (decision 22).
- The theme lives only in the browser (decision 15). A small script in `index.html` reads `accountable-mode` from localStorage. For System, it asks the browser whether the device is set to dark. It sets `data-mode="dark"` on the `html` element before the app's code and styles load, so the first paint is already in the right mode (R13.3). It also sets the CSS `color-scheme`, so the browser draws its own controls in the same mode (R13.5). The menu changes the attribute and the stored value. While the choice is System, the app follows the device as it changes (R13.8). The backend knows nothing about the theme.
- The backend keeps all the rules in section 1.4 and 1.5, and checks who's signed in on every request (R14.6). The frontend repeats the field checks for quick feedback, but the backend decides.
- `data/` is git-ignored. Tests set `ACCOUNTABLE_DB` to a SQLite file of their own and use other ports.

### 2.5 Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and optimistic updates | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts (line, bar and funnel charts) |
| Drag and drop | dnd-kit (with its keyboard sensor for R10.9) |
| Dialogs, menus, checkboxes | Radix UI primitives |
| Forms | React Hook Form with Zod |
| Dates | date-fns, with the browser's `Intl` for the team's time zone |
| Icons | Lucide |
| Fonts | Fontsource |
| Running both servers | concurrently |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, uvicorn |
| Postgres | psycopg 3 (`psycopg[binary]`), the driver for SQLAlchemy |
| Checking tokens | PyJWT with its `crypto` extra, which checks signatures against the project's published public keys |
| Time zones | `tzdata`, since Windows has no time zone database for Python's `zoneinfo` |
| Reading `.env` | python-dotenv |
| Tests | Vitest with Testing Library, pytest with FastAPI's TestClient, Playwright Test |

All of these are popular and maintained, as `docs/TECH_STACK.md` asks. Styling uses CSS Modules with the colors and sizes in section 2.1 as CSS variables. Every color is defined once, in `styles/tokens.css`: the light values on `:root` and the dark values under `[data-mode="dark"]`. Components, stage colors, charts and the logo use only these variables, with no color values of their own.

### 2.8 Frontend structure

```
frontend/src/
  main.tsx, App.tsx       routes and layout, and the sign-in screen while signed out
  api/                    one file per resource, typed fetch calls, TanStack Query hooks, search, config
  auth/                   signing in and out with Supabase Auth, keeping and renewing the tokens
  components/             Sidebar, TopBar, TopSearch, SearchBox, UserMenu, DataTable, Dialog, ConfirmDelete, Badge, Money, Timeline, ActivityForm, AddedBy
  pages/                  SignIn, Dashboard, Organizations, OrganizationPage, Contacts, ContactPage, Deals, DealPage, Pipeline
  lib/                    money and date formatting in the team's time zone, stage colors and probabilities, late and overdue rules, initials, reading and saving the theme
  styles/                 brand variables for both modes and global styles
```

- `lib/` holds the rules the screens repeat (late, overdue, formatting, initials), with unit tests.
- After any change, every query is marked stale and the ones on screen reload, so every screen agrees. After a delete, the deleted record's own query is left out, so it doesn't answer 404 on the way out. The board's move updates the cache first (R10.5) and rolls back if the server refuses.
- Queries reload when the tab comes back into view, so other people's changes show (R14.12). A 401 from any call shows the sign-in screen. Signing out clears the query cache.

### 2.9 Backend structure

```
backend/
  app/
    main.py        FastAPI app, routers, start-up (settings, migrations, seed if new), serving the built frontend
    settings.py    reading and checking the settings (R16.1, R16.2)
    auth.py        checking the token and giving each route the signed-in person
    stand_in_auth.py  the test mode's stand-in for Supabase Auth
    static.py      serving the built frontend and the app's page for any other address
    clock.py       today and now in the team's time zone
    db.py          engine, tables, connection per request
    migrations.py  the numbered changes to the tables, and running the ones not yet run
    schemas.py     Pydantic models for requests and replies
    rules.py       probability, late, overdue, delete checks
    search.py      matching names for the top bar's search
    routers/       organizations, contacts, deals, activities, dashboard, pipeline, search, config
    seed.py        sample data, also run by `npm run seed`
  tests/
```
