import { expect, test } from './fixtures';
import { api, openRowMenu } from './helpers';

test('add, search, sort, edit and open an organization, then add a contact and a deal from it', async ({ page, request }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByLabel(/Name/).fill('Zephyr Analytics');
  await dialog.getByLabel('Website').fill('zephyr.example');
  await dialog.getByLabel('Industry').fill('Professional services');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Organization added', { exact: true })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(26);

  // Search
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('zephyr');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('');
  await expect(page.locator('tbody tr')).toHaveCount(26);

  // Sort by each column
  const rows = await api<any[]>(request, '/organizations');
  for (const heading of ['Name', 'Industry', 'Website', 'Contacts', 'Open deals', 'Open pipeline']) {
    await page.getByRole('button', { name: new RegExp(`^${heading}`) }).click();
    await expect(page.getByRole('columnheader', { name: new RegExp(`^${heading}`) })).toHaveAttribute('aria-sort', /ascending|descending/);
  }
  await page.getByRole('button', { name: /^Contacts/ }).click(); // Contacts, ascending
  await expect(page.getByRole('columnheader', { name: /^Contacts/ })).toHaveAttribute('aria-sort', 'ascending');
  const fewest = Math.min(...rows.map((r) => r.contact_count));
  await expect(page.locator('tbody tr').first().locator('td').nth(3)).toHaveText(String(fewest));

  // Edit from the table
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('zephyr');
  await openRowMenu(page, 'Zephyr Analytics');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Zephyr Analytics' });
  await edit.getByLabel('Notes').fill('Met at the trade show.');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Organization saved', { exact: true })).toBeVisible();

  // Open it
  await page.getByRole('link', { name: 'Zephyr Analytics' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zephyr Analytics' })).toBeVisible();
  await expect(page.getByText('Met at the trade show.', { exact: true })).toBeVisible();

  // Add a contact from its page: the organization is filled in
  await page.getByRole('button', { name: 'Add contact' }).click();
  const contactDialog = page.getByRole('dialog', { name: 'Add contact' });
  await expect(contactDialog.getByLabel('Organization')).toHaveValue(/\d+/);
  await contactDialog.getByLabel(/Name/).fill('Ines Calloway');
  await contactDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: 'Ines Calloway' })).toBeVisible();

  // And a deal
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dealDialog = page.getByRole('dialog', { name: 'Add deal' });
  await dealDialog.getByLabel(/^Name/).fill('Zephyr pilot');
  await dealDialog.getByLabel(/Value/).fill('15000');
  await dealDialog.getByLabel('Main contact').selectOption({ label: 'Ines Calloway' });
  await dealDialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Zephyr pilot' })).toBeVisible();

  // A refresh keeps all of it
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Zephyr Analytics' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ines Calloway' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Zephyr pilot' })).toBeVisible();
  await expect(page.getByText('US$15,000', { exact: true })).toBeVisible();
});
