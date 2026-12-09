import { expect, test } from './fixtures';
import { api, money } from './helpers';

test('the dashboard shows figures and every section shows sample data', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();
  await expect(page.getByText('Every customer, every deal.', { exact: true })).toBeVisible();
  const dashboard = await api(request, '/dashboard');
  await expect(page.getByTestId('open-pipeline')).toContainText(money(dashboard.open.value_cents));

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Pipeline' }).click();
  await expect(page.getByRole('region', { name: 'New column' }).locator('[data-deal-id]').first()).toBeVisible();

  for (const [section, count] of [
    ['Deals', 80],
    ['Contacts', 80],
    ['Organizations', 25],
  ] as const) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section }).click();
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(count);
  }
});
