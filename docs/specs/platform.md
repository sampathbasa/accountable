# Spec: Platform

Part of the Accountable spec. The index is in `docs/spec.md`. Who uses it, the commands, the architecture, the libraries and the code layout.

## Decisions

1. **Node.js version.** `docs/TECH_STACK.md` asks for Node.js 24 or later.
   - **Decision:** use the current Node.js LTS.

2. **The one command needs a one-time setup first.** `npm run dev` can't work until Node.js and uv are installed and `npm install` has run. The first `uv sync` also downloads Python 3.12, which needs an internet connection once.
   - **Decision:** `docs/STATUS.md` documents the setup: install Node.js and uv, then run `npm install` once (it runs `uv sync` too). After that, `npm run dev` is the one command, and it works offline.

## 1. Requirements

### 1.1 Who and where

- **R1.1** One salesperson uses the app in Google Chrome on their own computer.
- **R1.2** Screens are designed for 1440×900 and work down to 1280×800. Light mode is the default, with a dark mode the user can switch to (section 1.8).
- **R1.3** The app needs no internet connection once it's set up (decision 2).
- **R1.4** Every change is saved as it's made, with no Save-all button. Changes survive a refresh and a restart.
- **R1.5** Every screen loads and responds within half a second with 100 organizations, 300 contacts, 200 deals and 1,000 activities.
- **R1.6** "Today" is the computer's local date. The frontend and backend run on the same computer, so they agree.

### 1.2 Commands

- **R2.1** `npm install` is the one-time setup. It installs the frontend's packages and runs `uv sync` for the backend.
- **R2.2** `npm run dev` starts the backend and the frontend together and opens the dashboard in the default browser.
- **R2.3** `npm run seed` deletes all the data and loads the sample data. It works whether or not the app is running, and the app shows the new data on the next page load.
- **R2.4** `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests, and fails if any fail. The tests use a database of their own.
- **R2.5** When the database file doesn't exist, or exists with no tables in it, the backend creates the tables and loads the sample data. A database that already has its tables is left as it is.

## 2. Design

### 2.4 Architecture

```
Browser ── React app (Vite dev server, port 5173)
              │  /api/* proxied
              ▼
          FastAPI (uvicorn, port 8000)
              │  SQLAlchemy Core
              ▼
          SQLite file: data/accountable.db
```

- The frontend calls only the backend's JSON API. Vite proxies `/api` to the backend, so the browser sees one address.
- The mode lives only in the browser (decision 15). A small script in `index.html` reads `accountable-mode` from localStorage and sets `data-mode="dark"` on the `html` element before the app's code and styles load, so the first paint is already in the right mode (R13.3). It also sets the CSS `color-scheme`, so the browser draws its own controls in the same mode (R13.5). The toggle changes the attribute and the stored value. The backend knows nothing about the mode.
- The backend keeps all the rules in section 1.4 and 1.5. The frontend repeats the field checks for quick feedback, but the backend decides.
- `data/` is git-ignored. Tests set `ACCOUNTABLE_DB` to a file of their own and use other ports.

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
| Dates | date-fns |
| Icons | Lucide |
| Fonts | Fontsource |
| Running both servers | concurrently |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, uvicorn |
| Tests | Vitest with Testing Library, pytest with FastAPI's TestClient, Playwright Test |

All of these are popular and maintained, as `docs/TECH_STACK.md` asks. Styling uses CSS Modules with the colors and sizes in section 2.1 as CSS variables. Every color is defined once, in `styles/tokens.css`: the light values on `:root` and the dark values under `[data-mode="dark"]`. Components, stage colors, charts and the logo use only these variables, with no color values of their own. Dark mode needs no new library.

### 2.8 Frontend structure

```
frontend/src/
  main.tsx, App.tsx       routes and layout
  api/                    one file per resource, typed fetch calls, TanStack Query hooks
  components/             Sidebar, DataTable, Dialog, ConfirmDelete, Badge, Money, Timeline, ActivityForm
  pages/                  Dashboard, Organizations, OrganizationPage, Contacts, ContactPage, Deals, DealPage, Pipeline
  lib/                    money and date formatting, stage colors and probabilities, late and overdue rules, reading and saving the mode
  styles/                 brand variables for both modes and global styles
```

- `lib/` holds the rules the screens repeat (late, overdue, formatting), with unit tests.
- After any change, every query is marked stale and the ones on screen reload, so every screen agrees. After a delete, the deleted record's own query is left out, so it doesn't answer 404 on the way out. The board's move updates the cache first (R10.5) and rolls back if the server refuses.

### 2.9 Backend structure

```
backend/
  app/
    main.py        FastAPI app, routers, start-up (create tables, seed if new)
    db.py          engine, tables, connection per request
    schemas.py     Pydantic models for requests and replies
    rules.py       probability, late, overdue, delete checks
    routers/       organizations, contacts, deals, activities, dashboard, pipeline
    seed.py        sample data, also run by `npm run seed`
  tests/
```
