# Spec: Shared data rules

Part of the Accountable spec. The index is in `docs/spec.md`. Rules and conventions that apply to every record and route. Each area file holds its own record, rules, tables and routes.

## 1. Requirements

### 1.3 Records

Fields not marked required are optional. Text fields are trimmed, and a required text field can't be blank.

Every organization, contact, deal and activity also has Added by and Last changed by, which the app sets from the person signed in (R14.7). They can't be typed in or sent.

### 1.5 Deleting

Every delete opens a dialog first. It names the record, says what else will be deleted, with counts, and has Cancel and Delete buttons. If the delete is blocked, the dialog says why, lists the blocking deals as links, and has only a Close button. The backend checks the same rules, so a blocked delete can't happen through the API either.

- **R4.5** Deletes happen in one database transaction, so a failure leaves nothing half-deleted.

## 2. Design

### 2.6 Database

Postgres on Supabase. The tests and `npm run dev:test` use SQLite files, with foreign keys turned on. Tables are defined once, with SQLAlchemy Core `Table` objects, and the same code runs on both databases, with no SQL written for one of them only. Migrations create and change the tables when the backend starts (R16.3).

- Money is stored as whole cents, so totals don't drift.
- Dates are ISO text (`2026-12-09`), and date-times are ISO text without a time zone (`2026-12-09T14:30:00`), in the team's time zone, `TEAM_TIMEZONE` (decision 24).
- Indexes on every foreign key, on `deals(stage, position)` and on `activities(follow_up_date, done)`.
- The delete rules in 1.5 run in Python inside one transaction, rather than as `ON DELETE CASCADE`, because they depend on what else an activity is linked to.
- `created_by` and `updated_by` on every record table (section 2.6 of `docs/specs/accounts.md`).

### 2.7 API

All under `/api`. Bodies are JSON. Money is sent as cents. Every route needs a signed-in person's token, except the two below (R14.6). A missing or bad token returns 401. A failed check returns 422 with a message per field. A blocked delete returns 409 with the blocking deals. A missing record returns 404.

| Method and path | Does |
|---|---|
| `GET /health` | `{"ok": true}`, so the tests and Render can tell the backend has started. No sign-in needed |
| `GET /config` | The Supabase URL, the publishable key and the team's time zone, for the browser (decision 22). No sign-in needed |

With at most a few hundred records, lists return everything at once, and searching and sorting the tables happen in the browser. That keeps typing in a table's search box instant. The top bar's search runs in the backend (decision 21).
