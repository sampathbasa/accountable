import { defineConfig } from '@playwright/test';

// The e2e tests use their own database and ports, so they never touch data/accountable.db
// or a running `npm run dev` (plan 2.8).
export const E2E_DB = 'data/e2e.db';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  // CI also writes an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    channel: 'chrome',
    baseURL: 'http://localhost:5174',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command:
        'uv run python -m backend.app.seed && uv run uvicorn --factory backend.app.main:create_app --port 8001 --log-level warning',
      // Test mode never reads .env or DATABASE_URL, so no test run can reach the team's data.
      env: { ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_TEST_AUTH: '1', TEAM_TIMEZONE: 'Europe/London' },
      url: 'http://127.0.0.1:8001/api/health',
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // Vite 8 refuses a second dev server for the same project. This one is meant to run beside
      // `npm run dev`, on its own port and database, so it skips that check.
      command: 'npm run dev -w frontend -- --port 5174 --bypass-lock',
      env: { API_PORT: '8001', ACCOUNTABLE_OPEN: '0' },
      url: 'http://localhost:5174',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // A production build for performance.spec.ts. React's development mode is two to three
      // times slower, so timings against the dev server measure the tooling, not the app.
      command: 'npx vite build --logLevel error && npx vite preview --port 5175 --strictPort',
      cwd: 'frontend',
      env: { API_PORT: '8001', ACCOUNTABLE_OPEN: '0' },
      url: 'http://localhost:5175',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
