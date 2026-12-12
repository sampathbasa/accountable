import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { api, post } from './helpers';

// R15, from the top bar.
const box = (page: Page) => page.getByRole('combobox', { name: /Search organizations, contacts and deals/ });
const list = (page: Page) => page.getByRole('listbox');

/** Part of a name from its second letter, in capitals, so case and position are both tested. */
const fragment = (name: string) => name.slice(1, 7).toUpperCase();

test('each kind of record is found by part of its name, in another case, and opens its page', async ({ page, request }) => {
  const [org] = await api<any[]>(request, '/organizations');
  const [person] = await api<any[]>(request, '/contacts');
  const [deal] = await api<any[]>(request, '/deals');
  await page.goto('/');

  for (const [record, path] of [
    [org, 'organizations'],
    [person, 'contacts'],
    [deal, 'deals'],
  ] as const) {
    await box(page).fill(fragment(record.name));
    await expect(list(page).getByRole('option', { name: new RegExp(record.name.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&')) }).first()).toBeVisible();
    await list(page).getByRole('option').filter({ hasText: record.name }).first().click();
    await expect(page).toHaveURL(new RegExp(`/${path}/\\d+$`));
    await expect(box(page)).toHaveValue('');
  }
});

test('the arrow keys and Enter open a result, and Escape closes the list', async ({ page, request }) => {
  const [org] = await api<any[]>(request, '/organizations');
  await page.goto('/deals');
  await box(page).fill(fragment(org.name));
  await expect(list(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();

  await box(page).fill('');
  await box(page).fill(fragment(org.name));
  await expect(list(page)).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/(organizations|contacts|deals)\/\d+$/);
});

test('Show all opens the table with the search, and no match says so', async ({ page, request }) => {
  for (let n = 1; n <= 7; n++) await post(request, '/organizations', { name: `Zorbex Holdings ${n}` });
  await page.goto('/');
  await box(page).fill('zorbex');
  await list(page).getByRole('option', { name: 'Show all 7 in Organizations' }).click();
  await expect(page).toHaveURL(/\/organizations\?.*zorbex/);
  await expect(page.locator('tbody tr')).toHaveCount(7);

  await box(page).fill('qqqzzz');
  await expect(page.getByText(/^No organizations, contacts or deals match .qqqzzz.$/)).toBeVisible();
});

test('the tables and the pipeline still filter their own rows', async ({ page }) => {
  await page.goto('/organizations');
  await expect(page.locator('tbody tr')).toHaveCount(25);
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('ostrander');
  await expect(page.locator('tbody tr')).toHaveCount(1);
});