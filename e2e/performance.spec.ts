import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

// Against the production build (see playwright.config.ts), with the large dataset.
test.use({ seedSize: 'large', baseURL: 'http://localhost:5175' });

const LIMIT = 500;

/**
 * Waits until `selector` matches at least `count` elements, checking every animation frame.
 * Playwright's assertions retry at 100, 250 and 500 ms, which would add up to a quarter of a
 * second to a timing.
 */
function shown(page: Page, selector: string, count = 1) {
  return page.waitForFunction(([s, n]) => document.querySelectorAll(s as string).length >= (n as number), [selector, count], {
    polling: 'raf',
  });
}

test('with the large dataset, each screen shows its content and a search answers within half a second', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('open-pipeline')).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Sections' });

  const screens: [string, string, number][] = [
    ['Pipeline', '[aria-label="New column"] [data-deal-id]', 1],
    ['Deals', 'tbody tr', 200],
    ['Contacts', 'tbody tr', 300],
    ['Organizations', 'tbody tr', 100],
    ['Dashboard', '[data-testid="open-pipeline"]', 1],
  ];
  // One visit to each screen first, so the timings below don't include loading its code.
  for (const [name, selector, count] of screens) {
    await nav.getByRole('link', { name }).click();
    await shown(page, selector, count);
  }
  for (const [name, selector, count] of screens) {
    const started = Date.now();
    await nav.getByRole('link', { name }).click();
    await shown(page, selector, count);
    expect(Date.now() - started, `${name} took too long`).toBeLessThan(LIMIT);
  }

  await nav.getByRole('link', { name: 'Contacts' }).click();
  await shown(page, 'tbody tr', 300);
  const started = Date.now();
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('zzz-no-match');
  await page.waitForFunction(() => document.body.textContent?.includes('No contacts match "zzz-no-match"'), undefined, { polling: 'raf' });
  expect(Date.now() - started, 'search took too long').toBeLessThan(LIMIT);
});
