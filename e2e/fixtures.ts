import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { test as base, expect, type APIRequestContext, type ConsoleMessage } from '@playwright/test';

export { expect };

export const E2E_DB = path.resolve('data/e2e.db');
export const API_ORIGIN = 'http://127.0.0.1:8001';
export const TEST_PASSWORD = 'test-password';
export const TEST_USER = 'test@example.com';
export const OTHER_USER = 'alex@example.com';
export const SESSION_KEY = 'accountable-session';
// The test mode answers on any address of the backend. The key only has to be there.
const API_KEY = 'test-publishable-key';

export interface StoredSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  email: string;
}

/** Signs in against the backend's stand-in for Supabase Auth, as the browser does. */
export async function signInAs(email: string, origin = API_ORIGIN): Promise<StoredSession> {
  const r = await fetch(`${origin}/api/test-auth/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: API_KEY },
    body: JSON.stringify({ email, password: TEST_PASSWORD }),
  });
  if (!r.ok) throw new Error(`Signing in as ${email} failed: ${r.status}`);
  const body = await r.json();
  return { access_token: body.access_token, refresh_token: body.refresh_token, expires_at: body.expires_at, email };
}

/**
 * Console messages every test may print. Each entry needs a comment saying why it can't be fixed.
 * Tests that cause an error on purpose (a refused move) list it with `test.use({ expectedConsole })`.
 */
export const ALLOWED_CONSOLE: RegExp[] = [];

/** Resets data/e2e.db to the sample data. */
export function seed(size: 'normal' | 'large' = 'normal') {
  execFileSync('uv', ['run', 'python', '-m', 'backend.app.seed', '--size', size], {
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB, TEAM_TIMEZONE: 'Europe/London' },
    stdio: 'pipe',
  });
}

interface Options {
  seedSize: 'normal' | 'large';
  expectedConsole: RegExp[];
  /** Signed in as test@example.com before the page loads. Turn off to see the sign-in screen. */
  signedIn: boolean;
}

export const test = base.extend<Options & { seeded: void; consoleGuard: void; session: StoredSession | null }>({
  seedSize: ['normal', { option: true }],
  expectedConsole: [[], { option: true }],
  signedIn: [true, { option: true }],

  // One sign-in for each test, since a session expires and its refresh token works once.
  session: async ({ signedIn }, use) => {
    await use(signedIn ? await signInAs(TEST_USER) : null);
  },

  // Put the session in localStorage before the first page loads, but only once for each tab, so
  // a test that signs out or clears it isn't signed in again by a reload.
  page: async ({ page, session }, use) => {
    if (session) {
      await page.addInitScript(
        ([key, value]) => {
          if (sessionStorage.getItem('e2e-session-added')) return;
          sessionStorage.setItem('e2e-session-added', '1');
          localStorage.setItem(key, value);
        },
        [SESSION_KEY, JSON.stringify(session)],
      );
    }
    await use(page);
  },

  request: async ({ playwright, baseURL, session }, use) => {
    const headers = session ? { Authorization: `Bearer ${session.access_token}` } : undefined;
    const context: APIRequestContext = await playwright.request.newContext({ baseURL, extraHTTPHeaders: headers });
    await use(context);
    await context.dispose();
  },

  seeded: [
    async ({ seedSize }, use) => {
      seed(seedSize);
      await use();
    },
    { auto: true },
  ],

  consoleGuard: [
    async ({ page, expectedConsole }, use) => {
      const problems: string[] = [];
      const allowed = [...ALLOWED_CONSOLE, ...expectedConsole];
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('console', (msg: ConsoleMessage) => {
        if (msg.type() !== 'error' && msg.type() !== 'warning') return;
        const text = msg.text();
        if (allowed.some((pattern) => pattern.test(text))) return;
        problems.push(`console ${msg.type()}: ${text}`);
      });
      await use();
      expect(problems, 'the page logged errors or warnings').toEqual([]);
    },
    { auto: true },
  ],
});
