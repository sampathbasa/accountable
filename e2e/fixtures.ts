import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { test as base, expect, type ConsoleMessage } from '@playwright/test';

export { expect };

export const E2E_DB = path.resolve('data/e2e.db');

/**
 * Console messages every test may print. Each entry needs a comment saying why it can't be fixed.
 * Tests that cause an error on purpose (a refused move) list it with `test.use({ expectedConsole })`.
 */
export const ALLOWED_CONSOLE: RegExp[] = [];

/** Resets data/e2e.db to the sample data. */
export function seed(size: 'normal' | 'large' = 'normal') {
  execFileSync('uv', ['run', 'python', '-m', 'backend.app.seed', '--size', size], {
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    stdio: 'pipe',
  });
}

interface Options {
  seedSize: 'normal' | 'large';
  expectedConsole: RegExp[];
}

export const test = base.extend<Options & { seeded: void; consoleGuard: void }>({
  seedSize: ['normal', { option: true }],
  expectedConsole: [[], { option: true }],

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
