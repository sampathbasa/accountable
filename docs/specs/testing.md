# Spec: Testing and sign-off

Part of the Accountable spec. The index is in `docs/spec.md`.

## 2. Design

### 2.10 Testing

- **Backend (pytest):** every rule in 1.4 and 1.5, each API route's success and failure cases, the dashboard figures against a small known dataset, and the seed's counts and dates. Also:
  - **Sign-in:** every route refuses a missing, malformed, expired or wrongly signed token, or one from the wrong issuer or audience, and `GET /health` and `GET /config` answer without one.
  - **Who:** adding and changing a record sets Added by and Last changed by from the token, a value sent in the request is ignored, and renumbering cards or deleting another record doesn't change them (R14.7).
  - **Search:** case folding with accented names, the order of results, the limit of 5 and the totals (R15.2, R15.3).
  - **Settings and time:** a missing or wrong setting stops the start (R16.2). "Today" follows `TEAM_TIMEZONE` around midnight in a zone far from the server's (R1.6).
  - **Migrations:** they build an empty database, and they bring a database from before sign-in up to date, keeping its data (R16.3).
  - **Test mode:** it refuses to start on a database that isn't a SQLite file (decision 19).
  - **Serving the app:** any address outside `/api` returns the app's page (R16.6).
- **Frontend (Vitest):** formatting in the team's time zone, late and overdue rules, table search and sort, forms' checks, the delete dialog's wording, the initials rule (R14.10), the sign-in screen's errors, the search box's keyboard use and how it throws away late replies (R15.7, R15.9), the theme choice and how it's read and saved, including a missing or unknown value, a localStorage that fails, and System following a change in the device's setting, and the contrast of every text color pair in section 2.1 in both modes.
- **End to end (Playwright with installed Chrome):** start on a freshly seeded test database, with the test sign-in (section 2.13), and walk through every section and action:
  - signed out, a page shows the sign-in screen, and after signing in that page opens; a wrong password shows its message; signing out shows the sign-in screen again
  - add, search, sort, edit and delete in each table
  - the delete rules, including the blocked cases
  - drag a card between and within columns and refresh
  - log a follow-up and see it on the dashboard
  - mark a deal won and see the dashboard change
  - add a record as `test@example.com`, then sign in as `alex@example.com`, change it, and see both people on its page
  - find an organization, a contact and a deal from the top bar by part of a name, in another case, and open each
  - choose Dark in the menu, reload and see it kept, then choose System with the device set to dark and then light, then choose Light and reload
  A screenshot test saves the dashboard and the pipeline in both modes, and the sign-in screen and the open menu in light mode. Each test fails if the browser console shows an error, unless the test lists that message as expected, for example after a refused move.
- **Where tests run:** the backend tests use a temporary SQLite database each. The end-to-end tests use `data/e2e.db`, the backend on port 8001 and the frontend on port 5174, so they can run beside `npm run dev`. The performance test (R1.5) runs against a production build on port 5175, since React's development mode measures the tooling rather than the app.
- **No Supabase, no secrets.** Every test sets its own settings, ignores `.env`, and signs in with the test mode or with keys the test makes itself. No test reaches Supabase or the internet, so `npm run check` gives the same result with or without the settings in `.env`, and CI needs no secrets.
- **Fast unit tests.** Every unit test, frontend and backend, runs in under a second on this computer, because CI runs on a much slower machine. Tests that need signing keys make them once per run, not once per test.
- **ui-check** runs against `npm run dev:test` (R2.6) and signs in as `test@example.com`.

### 2.11 Sign-off

Passing tests is necessary but isn't enough. Before a change is called done, someone uses the app in Chrome as a salesperson would, through every section and action above, checks each screen by eye against this spec and the chosen mockup, and sees no console errors. That walk-through is done in light mode and again in dark mode, with dialogs, menus, messages, chart tooltips, the search results and a dragged card checked in both. It runs on the built app with `npm run build` and `npm start`, signed in against Supabase with a real account (R16.8).
