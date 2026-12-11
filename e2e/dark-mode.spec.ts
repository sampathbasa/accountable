import type { Locator, Page } from '@playwright/test';

import { expect, seed, test } from './fixtures';
import { api, card, column } from './helpers';

// Dark mode (docs/spec.md 1.8, R13.1 to R13.8).
const LIGHT_PAGE = 'rgb(240, 244, 245)'; // #F0F4F5
const DARK_PAGE = 'rgb(4, 35, 46)'; // #04232E
const BLACK = 'rgb(0, 0, 0)';
const SEA_MIST = 'rgb(205, 216, 219)';
// The production build links its CSS from the page, so it shows what's painted before any script
// runs. The dev server adds styles from JavaScript, and its React preamble needs its scripts.
const BUILT_APP = 'http://localhost:5175';

const toggle = (page: Page) => page.getByRole('button', { name: /^(Dark|Light) mode$/ });
const background = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);

async function expectLight(page: Page) {
  await expect(toggle(page)).toHaveAccessibleName('Dark mode');
  await expect(page.locator('html')).not.toHaveAttribute('data-mode');
  await expect.poll(() => background(page.locator('body'))).toBe(LIGHT_PAGE);
}

async function expectDark(page: Page) {
  await expect(toggle(page)).toHaveAccessibleName('Light mode');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await expect.poll(() => background(page.locator('body'))).toBe(DARK_PAGE);
}

/** Answers every script with an empty one, so only index.html's inline script runs. */
async function blockAppScripts(page: Page) {
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'script'
      ? route.fulfill({ contentType: 'text/javascript', body: '' })
      : route.continue(),
  );
}

test('the toggle switches modes, and a reload keeps the choice', async ({ page }) => {
  await page.goto('/');
  await expectLight(page);

  await toggle(page).click();
  await expectDark(page);
  await page.reload();
  await expectDark(page);

  await toggle(page).click();
  await expectLight(page);
  await page.reload();
  await expectLight(page);
});

test('dark mode stays on through every section and in a new tab', async ({ page, context }) => {
  await page.goto('/');
  await toggle(page).click();
  const sections = page.getByRole('navigation', { name: 'Sections' });
  for (const [name, heading] of [
    ['Pipeline', 'Pipeline'],
    ['Deals', 'Deals'],
    ['Contacts', 'Contacts'],
    ['Organizations', 'Organizations'],
    ['Dashboard', 'Dashboard'],
  ]) {
    await sections.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expectDark(page);
  }

  const other = await context.newPage();
  await other.goto('/deals');
  await expectDark(other);
  await other.close();
});

test('a saved dark mode is there before the app has run (R13.3)', async ({ page }) => {
  await page.goto(`${BUILT_APP}/`);
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'dark'));
  await blockAppScripts(page);
  await page.goto(`${BUILT_APP}/deals`);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-mode', 'dark');
  expect(await html.evaluate((el) => getComputedStyle(el).colorScheme)).toBe('dark');
  expect(await background(page.locator('body'))).toBe(DARK_PAGE);
});

test('switching keeps the page, its search, sort and filter (R13.4)', async ({ page, request }) => {
  const deal = (await api<any[]>(request, '/deals')).find((d) => ['new', 'qualified'].includes(d.stage))!;
  await page.goto('/deals');
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Open/ }).click();
  await page.getByRole('button', { name: /^Value/ }).click();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name);
  await expect(page.locator('tbody tr').first()).toContainText(deal.name);

  const url = page.url();
  const rows = await page.locator('tbody tr').allTextContents();
  await toggle(page).click();
  await expectDark(page);

  expect(page.url()).toBe(url);
  await expect(page.getByRole('searchbox', { name: 'Search deals' })).toHaveValue(deal.name);
  await expect(page.getByRole('columnheader', { name: /^Value/ })).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Open/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('tbody tr').allTextContents()).toEqual(rows);
});

test('an unknown stored value opens in light mode (R13.2)', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'blue'));
  await page.reload();
  await expectLight(page);
});

test('reseeding the database keeps the choice (R13.2)', async ({ page }) => {
  await page.goto('/');
  await toggle(page).click();
  seed();
  await page.reload();
  await expectDark(page);
});

test('dark mode reaches dialogs, menus, messages, tooltips and a dragged card (R13.5)', async ({ page, request }) => {
  const deal = (await api<any[]>(request, '/deals'))[0];
  await page.goto('/deals');
  await toggle(page).click();
  await expectDark(page);

  await page.getByRole('button', { name: 'Add deal' }).click();
  const form = page.getByRole('dialog', { name: 'Add deal' });
  expect(await background(form)).toBe(BLACK);
  expect(await background(page.locator('[data-state="open"][class*="overlay"]'))).toBe('rgba(0, 0, 0, 0.6)');
  expect(await background(form.getByLabel(/^Name/))).toBe(BLACK);
  expect(await form.locator('input[type="date"]').first().evaluate((el) => getComputedStyle(el).colorScheme)).toBe('dark');
  await page.keyboard.press('Escape');

  await page.locator('tbody tr').first().getByRole('button', { name: /^Actions for/ }).click();
  expect(await background(page.getByRole('menu'))).toBe(BLACK);
  await page.keyboard.press('Escape');

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  expect(await background(page.getByRole('alertdialog'))).toBe(BLACK);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  const message = page.locator('li', { hasText: 'Deal saved' });
  await expect(message).toBeVisible();
  expect(await background(message)).toBe(SEA_MIST);

  await page.goto('/');
  const chart = page.getByTestId('revenue-chart');
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6);
  const tooltip = chart.locator('.recharts-default-tooltip');
  await expect(tooltip).toBeVisible();
  expect(await background(tooltip)).toBe(BLACK);
  expect(await tooltip.locator('.recharts-tooltip-item').first().evaluate((el) => getComputedStyle(el).color)).toBe(SEA_MIST);

  const mover = (await api(request, '/pipeline')).columns[0].cards[0];
  await page.goto('/pipeline');
  const from = (await card(page, mover.id).boundingBox())!;
  const to = (await column(page, 'qualified').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 260, { steps: 20 });
  const lifted = page.locator('[class*="_overlay_"][class*="_card_"]');
  await expect(lifted).toBeVisible();
  expect(await background(lifted)).toBe(BLACK);
  await page.keyboard.press('Escape');
  await page.mouse.up();
});

test('the toggle works from the keyboard and shows the focus ring', async ({ page }) => {
  await page.goto('/');
  await expect(toggle(page)).toBeVisible();
  for (let i = 0; i < 20 && !(await toggle(page).evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(toggle(page)).toBeFocused();
  expect(await toggle(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  expect(await toggle(page).evaluate((el) => getComputedStyle(el).outlineColor)).toBe('rgb(14, 120, 154)');
  await page.keyboard.press('Enter');
  await expectDark(page);
  expect(await toggle(page).evaluate((el) => getComputedStyle(el).outlineColor)).toBe('rgb(92, 184, 216)');
});
