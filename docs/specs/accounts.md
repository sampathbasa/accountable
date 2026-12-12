# Spec: Sign-in and people

Part of the Accountable spec. The index is in `docs/spec.md`. Signing in and out, who added and changed each record, and the menu under your initials. The theme choice in that menu is in `docs/specs/dark-mode.md`, and the settings that point at Supabase are in `docs/specs/deployment.md`.

## Decisions

18. **How the backend checks a token.** Every API request carries the token Supabase Auth gave the browser at sign-in, and the backend has to know it's real without holding a secret.
    - **Decision:** the backend checks the token's signature with the Supabase project's public signing keys, which it reads from `SUPABASE_URL` and keeps for a while, then checks who issued it, who it's for and that it hasn't expired. The person's email comes from the checked token. The Supabase project must use Supabase's asymmetric JWT signing keys, so the public keys are published.
    - **Turned down:** asking Supabase about each token on every request, which adds a round trip to every request and fails whenever Supabase is slow. The project's shared JWT secret, which would be one more secret to keep in `.env` and in Render.

19. **How the tests sign in without Supabase.** The end-to-end tests and ui-check have to sign in, but they can't use anyone's real password or reach Supabase, and CI has no secrets.
    - **Decision:** a test mode, turned on by `ACCOUNTABLE_TEST_AUTH=1`, where the backend also plays the part of Supabase Auth (section 2.13). The browser signs in exactly as it does against Supabase, and the backend checks the token the same way, with keys the test mode makes when it starts. The test users and their password are written in the repo and belong to nobody. The backend refuses to start in test mode unless the database is a SQLite file, so it can't run against the team's data.
    - **Turned down:** a switch that skips the token check in tests. It could reach production by mistake, and it would leave the real check untested end to end.

20. **How a person is stored on a record.** A record has to keep who added it and who last changed it, and still show them after someone is removed from Supabase.
    - **Decision:** each record stores the person's email as text, as it was when the change was made. There is no users table and no link to Supabase's users.
    - **Turned down:** storing Supabase's user ID and looking up the email when showing it. A removed person's records would lose their name, and every page would need Supabase.

## 1. Requirements

### 1.9 Sign-in and people

- **R14.1 Signed out.** Signed out, every page shows the sign-in screen in place of the page, at the same address. After signing in, the page that was asked for opens.
- **R14.2 Sign-in screen.** The screen asks for an email and a password, with a Sign in button. There's no way to sign up, sign in with Google, use a magic link or reset a password. People are added and removed in the Supabase dashboard. Under the button it says "No account? Ask whoever runs Accountable to add you."
- **R14.3 Sign-in errors.** A blank field says "Enter your email" or "Enter your password" under it. A wrong email or password says "That email and password don't match. Check them and try again." If Supabase can't be reached, it says "Can't reach the sign-in service. Check your internet connection and try again." While it's signing in, the button says "Signing in" and can't be pressed again.
- **R14.4 Staying signed in.** Signing in lasts across reloads, new tabs and restarts of the browser, and it's renewed while the app is in use. When it ends, the next page or action shows the sign-in screen, and signing in again goes back to the same page.
- **R14.5 Signing out.** Sign out, in the menu (R14.9), ends the session in this browser, clears the data the browser holds, and shows the sign-in screen. Other browsers stay signed in.
- **R14.6 The backend decides.** Every API route refuses a request without a valid token, apart from `GET /api/health` and `GET /api/config`, which hold no data (section 2.7), and, in test mode only, the stand-in sign-in routes (section 2.13). The backend takes the person from the checked token (decision 18), never from the request. A person removed in Supabase can't sign in again. A session they already had ends when its access token expires, which is within an hour with Supabase's default settings, since the refresh is then refused.
- **R14.7 Who added and changed a record.** Each organization, contact, deal and activity records who added it and who last changed it, as the person's email at the time (decision 20). Adding sets both. Editing, moving a deal, marking a follow-up done and the "Make {name} a customer" button set who last changed it. A change the app makes as a result of another one doesn't count as a change by anyone: renumbering the other cards in a column after a move, or an activity losing its contact or deal when one is deleted, leaves who last changed those records as it was. Deletes aren't recorded.
- **R14.8 Where it's shown.** An organization's, contact's or deal's page shows "Added by {email}, {date}" and "Last changed by {email}, {date}" under its details. Each activity in a timeline shows "Added by {email}". Records from the sample data, which nobody signed in to add, show "Sample data" in place of the email (R12.8). A removed person's email still shows.
- **R14.9 Your menu.** The right end of the top bar (section 2.3) has a round button with your initials. It opens a menu with your email at the top, the theme choice (R13.1), and Sign out. The button and every item can be reached and used with the keyboard, and Escape closes the menu.
- **R14.10 Initials.** Initials come from the part of the email before the @. If it has a dot, underscore, hyphen or plus in it, they're the first letters of its first two pieces: `sam.lee@acme.com` is SL. Otherwise they're its first two letters: `sam@acme.com` is SA. A one-letter name gives one initial. Initials are capitals.
- **R14.11 Everyone can do everything.** Anyone signed in can see, add, change and delete every record. There are no roles or permissions.
- **R14.12 Shared data.** Everyone works on the same records. A change one person makes shows for the others the next time a page loads or they come back to the tab. If two people edit the same record, the later save wins.

## 2. Design

### 2.3 Layout

**Sign-in screen**

- No sidebar and no top bar. A panel 400px wide sits in the middle of the page, in the mode's panel color.
- From the top: the logo ring and "Accountable", the tagline "Every customer, every deal." in Instrument Serif, "Sign in" as a section title, the Email and Password fields, then the Sign in button, a primary button the full width of the panel. The note from R14.2 sits under it in secondary text.
- A wrong password or an unreachable service shows its message above the button, styled like an error message (section 2.1).
- The screen follows the saved theme, like every other page.

**Your menu**

- The initials button is 40px across.
- The menu opens under it, aligned to its right edge, 240px wide, in the menu style (section 2.1).
- From the top: your email in secondary text, then a line, the label "Theme" with Light, Dark and System as a choice of one with a check beside the current one, then a line, then Sign out with a log-out icon.

### 2.6 Database

Each of `organizations`, `contacts`, `deals` and `activities` has two more columns:

| Column | Holds |
|---|---|
| `created_by` | The email of the person who added the record, or null for the sample data |
| `updated_by` | The email of the person who last changed it, or null for the sample data |

Both are text up to 320 characters, set only by the backend from the token. `created_at` and `updated_at` already record when.

### 2.7 API

- Every route except `GET /health` and `GET /config` needs an `Authorization: Bearer {token}` header. A missing, malformed, expired or wrongly signed token gets 401 with `{"detail": "Sign in to continue"}`, and the frontend shows the sign-in screen.
- Replies for an organization, contact, deal or activity include `created_by` and `updated_by`. A request can't set them: the backend ignores them if they're sent.

### 2.13 Checking sign-in

- **Signing in.** The browser sends the email and password to Supabase Auth's password sign-in, using `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from `GET /api/config`. It gets an access token and a refresh token, and keeps them in localStorage so a reload stays signed in (R14.4). It renews the access token with the refresh token before it expires. Signing out tells Supabase Auth to end the session, then removes both tokens.
- **Every request.** The frontend sends the access token on every API call. The backend checks it as decision 18 says: a signature from one of the project's public keys, the issuer `{SUPABASE_URL}/auth/v1`, the audience `authenticated`, and a time that hasn't passed. It reads the public keys from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, keeps them for 10 minutes, and reads them again early if a token names a key it doesn't have. If it can't reach Supabase and has no keys yet, the request gets 503 with "Can't check your sign-in right now. Try again in a minute."
- **The browser holds no secret.** The browser has only the publishable key and its own tokens. The backend has no Supabase secret at all.
- **Test mode** (decision 19). With `ACCOUNTABLE_TEST_AUTH=1`, the backend makes a signing key when it starts. It answers the Supabase Auth routes the browser uses, under `/api/test-auth/auth/v1`: password sign-in, token refresh, sign-out and the public keys. `GET /api/config` gives the path `/api/test-auth` as the Supabase URL, so the browser stays on the page's own address and Vite's `/api` proxy covers it. A full address built by the backend would name the backend's own host behind the proxy, and the browser would refuse it as cross-origin. Everything else runs as it does against Supabase, including the token check. The test users are `test@example.com` and `alex@example.com`, both with the password `test-password`, so a test can show two different people. The backend refuses to start in test mode when the database isn't a SQLite file, and `render.yaml` never sets it.
