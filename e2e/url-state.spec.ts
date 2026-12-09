import { expect, test } from './fixtures';

test('search, sort and filter survive a refresh', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Won/ }).click();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('licence');
  await page.getByRole('button', { name: /^Value/ }).click();
  await page.getByRole('button', { name: /^Value/ }).click();
  await expect(page).toHaveURL(/stage=won/);
  await expect(page).toHaveURL(/q=licence/);
  await expect(page).toHaveURL(/sort=value&dir=desc/);
  const rows = await page.locator('tbody tr').allTextContents();

  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search deals' })).toHaveValue('licence');
  await expect(page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Won/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('columnheader', { name: /^Value/ })).toHaveAttribute('aria-sort', 'descending');
  expect(await page.locator('tbody tr').allTextContents()).toEqual(rows);

  // Typing doesn't add history entries.
  await page.goto('/contacts');
  await page.getByRole('searchbox', { name: 'Search contacts' }).pressSequentially('abc');
  await page.goBack();
  await expect(page).toHaveURL(/\/deals\?/);
});
