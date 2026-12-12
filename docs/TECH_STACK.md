This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new. Sign-in is Supabase Auth: the browser signs in and the backend checks the token's signature against the project's public keys. The app runs as one web service on Render, built from a `Dockerfile`. The tests use SQLite files and a test mode that stands in for Supabase Auth, so they never reach Supabase.

The raw SQL is limited to what SQLAlchemy Core has no construct for: the SQLite pragmas and `BEGIN`, and the `ALTER TABLE ... ADD COLUMN` in `backend/app/migrations.py`, which SQLAlchemy builds from the table definition (decision 25).

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run dev:test` is `npm run dev` in test mode, with a test sign-in and the local SQLite file
- `npm run build` then `npm start` runs the built app as Render runs it
- `npm run seed` resets the local SQLite file to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
