# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

- A new top bar runs across the main area on every page. It holds the search box and, at the right, the menu under the user's initials.
- Typing in the top-bar search shows a dropdown of results grouped as organizations, contacts and deals. Picking a result opens that record's page. The search boxes in the tables and on the pipeline stay and keep filtering their own table.
- The data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and TEAM_TIMEZONE.
- Each organization, contact, deal and activity records who added it and who last changed it.
- A person is shown by their email address, such as sam@acme.com, and their initials come from it, such as SA. There are no display names. The record stores the email as it was when the change was made, so it still shows after someone is removed from Supabase.
- The sample data has no signed-in creator, so its records show "Sample data" as who added them.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres.
- The theme moves from the dark mode button into the menu. System follows the device's setting. A browser with nothing saved starts in light mode, as today, and the choice stays in that browser's localStorage, not with the user.
- Accountable now needs an internet connection, for Supabase. The tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- The whole team shares one time zone, set once as TEAM_TIMEZONE in .env and in Render. "Today", late deals, overdue follow-ups and every date and time the app shows use it, in the backend and in the browser, whatever the server's or a person's own time zone. This replaces the spec's R1.6, which relied on one computer's clock.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
