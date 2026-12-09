import { expect, test } from './fixtures';
import { api, column } from './helpers';

test('Add deal in Proposal puts the card at the top at 50%, and late cards show the badge', async ({ page, request }) => {
  const orgs = await api<any[]>(request, '/organizations');
  await page.goto('/pipeline');
  await column(page, 'proposal').getByRole('button', { name: /Add deal/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dialog.getByLabel(/Stage/)).toHaveValue('proposal');
  await expect(dialog.getByLabel(/Probability/)).toHaveValue('50');
  await dialog.getByLabel(/^Name/).fill('Harbour dashboards');
  await dialog.getByLabel(/Organization/).selectOption({ label: orgs[0].name });
  await dialog.getByLabel(/Value/).fill('30000');
  await dialog.getByLabel('Close date').fill('2020-01-15');
  await dialog.getByRole('button', { name: 'Save' }).click();

  const top = column(page, 'proposal').locator('[data-deal-id]').first();
  await expect(top).toContainText('Harbour dashboards');
  await expect(top).toContainText('50%');
  await expect(top).toContainText('US$30,000');
  await expect(top.getByText('Late')).toBeVisible();
  await expect(top.locator('.late')).toHaveCSS('color', 'rgb(198, 58, 92)');
});
