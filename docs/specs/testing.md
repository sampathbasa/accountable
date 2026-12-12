# Spec: Testing and sign-off

Part of the Accountable spec. The index is in `docs/spec.md`.

## 2. Design

### 2.10 Testing

- **Backend (pytest):** every rule in 1.4 and 1.5, each API route's success and failure cases, the dashboard figures against a small known dataset, and the seed's counts and dates.
- **Frontend (Vitest):** formatting, late and overdue rules, table search and sort, forms' checks, the delete dialog's wording, the mode toggle and how the mode is read and saved, including a missing or unknown value and a localStorage that fails, and the contrast of every text color pair in section 2.1 in both modes.
- **End to end (Playwright with installed Chrome):** start on a freshly seeded test database and walk through every section and action: add, search, sort, edit and delete in each table; the delete rules, including the blocked cases; drag a card between and within columns and refresh; log a follow-up and see it on the dashboard; mark a deal won and see the dashboard change; switch to dark mode, reload and see it kept, then switch back and reload. A screenshot test saves the dashboard and the pipeline in both modes. Each test fails if the browser console shows an error, unless the test lists that message as expected, for example after a refused move.
- **Where tests run:** the backend tests use a temporary database each. The end-to-end tests use `data/e2e.db`, the backend on port 8001 and the frontend on port 5174, so they can run beside `npm run dev`. The performance test (R1.5) runs against a production build on port 5175, since React's development mode measures the tooling rather than the app.

### 2.11 Sign-off

Passing tests is necessary but isn't enough. Before a change is called done, someone uses the app in Chrome as a salesperson would, through every section and action above, checks each screen by eye against this spec and the chosen mockup, and sees no console errors. That walk-through is done in light mode and again in dark mode, with dialogs, menus, messages, chart tooltips and a dragged card checked in both.
