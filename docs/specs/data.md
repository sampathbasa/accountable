# Spec: Shared data rules

Part of the Accountable spec. The index is in `docs/spec.md`. Rules and conventions that apply to every record and route. Each area file holds its own record, rules, tables and routes.

## 1. Requirements

### 1.3 Records

Fields not marked required are optional. Text fields are trimmed, and a required text field can't be blank.

### 1.5 Deleting

Every delete opens a dialog first. It names the record, says what else will be deleted, with counts, and has Cancel and Delete buttons. If the delete is blocked, the dialog says why, lists the blocking deals as links, and has only a Close button. The backend checks the same rules, so a blocked delete can't happen through the API either.

- **R4.5** Deletes happen in one database transaction, so a failure leaves nothing half-deleted.

## 2. Design

### 2.6 Database

SQLite with foreign keys turned on. Tables are defined with SQLAlchemy Core `Table` objects and created on start if missing.

- Money is stored as whole cents, so totals don't drift.
- Dates are ISO text (`2026-12-09`), and date-times are local ISO text without a time zone (`2026-12-09T14:30:00`), since everything runs on one computer.
- Indexes on every foreign key, on `deals(stage, position)` and on `activities(follow_up_date, done)`.
- The delete rules in 1.5 run in Python inside one transaction, rather than as `ON DELETE CASCADE`, because they depend on what else an activity is linked to.

### 2.7 API

All under `/api`. Bodies are JSON. Money is sent as cents. A failed check returns 422 with a message per field. A blocked delete returns 409 with the blocking deals. A missing record returns 404.

| Method and path | Does |
|---|---|
| `GET /health` | `{"ok": true}`, so the tests can tell the backend has started |

With at most a few hundred records, lists return everything at once, and searching and sorting happen in the browser. That keeps typing in the search box instant.
