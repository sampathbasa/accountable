# Spec: Settings and deployment

Part of the Accountable spec. The index is in `docs/spec.md`. The settings, the database on Supabase, migrations and the service on Render. The commands that use them are in `docs/specs/platform.md`.

## Decisions

22. **How the browser gets its settings.** The browser needs the Supabase URL, the publishable key and the team's time zone. They live in `.env` and in Render, which the backend reads.
    - **Decision:** the backend gives them to the browser from `GET /api/config`, which needs no sign-in, since all three are public. One build of the frontend works locally, in the tests and on Render, and changing a setting in Render needs no rebuild.
    - **Turned down:** building them into the frontend with Vite. Each place the app runs would need its own build, and the test mode's settings would end up in a build.

23. **`npm run seed` and the shared database.** `npm run seed` deletes everything and loads the sample data. On Supabase, that would wipe the whole team's work.
    - **Decision:** `npm run seed` resets only the local SQLite file, `data/accountable.db`, which `npm run dev:test` uses. It never connects to `DATABASE_URL`. Supabase gets the sample data once, when the app first starts on its empty database (R2.5).
    - **Turned down:** a seed that asks for confirmation before resetting Supabase. With no undo, even a confirmed reset of the team's data costs more than it gives.

## 1. Requirements

### 1.11 Settings and deployment

- **R16.1 Settings.** The backend reads four settings from the environment, or from `.env` at the repo root when the environment doesn't set them:
  - `DATABASE_URL`, the Postgres connection to the Supabase database.
  - `SUPABASE_URL`, the Supabase project's address.
  - `SUPABASE_PUBLISHABLE_KEY`, the project's publishable key, the only key the browser holds.
  - `TEAM_TIMEZONE`, the team's time zone as a name such as `Europe/London` (R1.6).
  `.env` is git-ignored. `.env.example`, which is committed, lists the four settings with no values.
- **R16.2 Missing settings.** If a setting is missing, or `TEAM_TIMEZONE` isn't a time zone name, the backend stops when it starts, with a message that names the setting and says where to set it. Messages and logs never show `DATABASE_URL`, since it holds the database password.
- **R16.3 Migrations.** Every time the backend starts, before it answers any request, it brings the database's tables up to date. Each change to the tables runs once, in order, and the database records which have run. They work the same on SQLite and on Postgres. An existing database keeps its data, including a `data/accountable.db` from before sign-in, whose records then show "Sample data" as who added them. If a migration fails, the backend doesn't start, and the database is left as it was before that migration.
- **R16.4 One web service.** On Render, Accountable is one web service on the free plan. FastAPI serves the built frontend and the API from the same address, `https://{service name}.onrender.com`. Render provides HTTPS.
- **R16.5 `render.yaml`.** A `render.yaml` at the repo root describes the service: the free plan, a Docker runtime built from the `Dockerfile` at the repo root (section 2.14), and its health check at `/api/health`. The image's start command is the same as `npm start`, on the port Render gives. It names the four settings from R16.1 without their values, so they're entered in Render's dashboard and never written in the repo.
- **R16.6 Links and reloads.** Any address outside `/api` that isn't a file of the built frontend returns the app's page, so a link to `/deals/12` or a reload on it opens that page. A path under `/api` that doesn't exist returns 404 as JSON.
- **R16.7 Sleeping.** Render's free plan stops the service after 15 minutes with no requests. The first request after that waits while it starts again, which Render says can take about a minute. The half-second limit in R1.5 applies once it's running.
- **R16.8 Same as Render, on this computer.** `npm run build` then `npm start` runs the app on this computer as Render runs it: one process serving the built frontend and the API on port 8000, migrations on start, signed in against Supabase with the settings in `.env`.

## 2. Design

### 2.14 Deployment

```
Browser ── https://{service}.onrender.com
              │  the built React app, and /api/*
              ▼
          FastAPI (uvicorn, one Render web service, free plan)
              │  SQLAlchemy Core               │  public signing keys
              ▼                                ▼
          Postgres on Supabase            Supabase Auth
```

- **The image.** The `Dockerfile` builds in two stages. The first uses the current Node.js LTS to run `npm run build`. The second uses Python 3.12 with uv, installs the backend from `uv.lock` without the dev tools, copies in `frontend/dist`, and starts uvicorn. A Docker image pins Node.js, Python and uv in the repo, so Render runs what this computer runs. `.dockerignore` keeps `.env`, `data/`, `node_modules/` and the test output out of the image.
- The build puts the frontend's production build in `frontend/dist`, which FastAPI serves. Files with a content hash in their name are cached for a year, and the page itself isn't cached, so a new release shows on the next load.
- `DATABASE_URL` is Supabase's session pooler connection string, which works over IPv4. Supabase's direct connection needs IPv6, which Render's outbound network doesn't offer.
- The database connection is opened when needed and returned to a small pool, kept small enough for the free plans' connection limits.
- Supabase's free plan pauses a project after a week with no use. A paused project has to be restored in the Supabase dashboard before Accountable can sign anyone in.
