import { expect, test } from './fixtures';
import { api, openRowMenu } from './helpers';

test('add a lead, use the status tabs, search, sort, edit and open', async ({ page, request }) => {
  const orgs = await api<any[]>(request, '/organizations');
  const org = orgs[0];
  await page.goto('/contacts');

  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByLabel(/Name/).fill('Quinn Abernethy');
  await dialog.getByLabel('Organization').selectOption({ label: org.name });
  await dialog.getByLabel('Email').fill('quinn@example.com');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Contact added', { exact: true })).toBeVisible();

  const contacts = await api<any[]>(request, '/contacts');
  const tabs = page.getByRole('group', { name: 'Status' });
  for (const [label, status] of [
    ['Lead', 'lead'],
    ['Qualified', 'qualified'],
    ['Customer', 'customer'],
  ]) {
    const count = contacts.filter((c) => c.status === status).length;
    const tab = tabs.getByRole('button', { name: new RegExp(`^${label}`) });
    await expect(tab).toContainText(String(count));
    await tab.click();
    await expect(page.locator('tbody tr')).toHaveCount(count);
  }
  await expect(tabs.getByRole('button', { name: /^All/ })).toContainText(String(contacts.length));
  await tabs.getByRole('button', { name: /^Lead/ }).click();

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('quinn');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('');

  await page.getByRole('button', { name: /^Name/ }).click();
  await expect(page.getByRole('columnheader', { name: /^Name/ })).toHaveAttribute('aria-sort', 'descending');
  const leads = contacts.filter((c) => c.status === 'lead').map((c) => c.name);
  const last = [...leads].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })).at(-1);
  await expect(page.locator('tbody tr').first().locator('td').first()).toHaveText(last!);

  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('quinn');
  await openRowMenu(page, 'Quinn Abernethy');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Quinn Abernethy' });
  await edit.getByLabel(/Status/).selectOption('customer');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('No contacts match "quinn"', { exact: true })).toBeVisible(); // left the Lead tab

  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: /^Customer/ }).click();
  await page.getByRole('link', { name: 'Quinn Abernethy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Quinn Abernethy' })).toBeVisible();
  await expect(page.getByRole('link', { name: org.name })).toHaveAttribute('href', `/organizations/${org.id}`);

  // A contact with deals shows them
  const deals = await api<any[]>(request, '/deals');
  const withDeal = deals.find((d) => d.main_contact_id !== null);
  await page.goto(`/contacts/${withDeal.main_contact_id}`);
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: withDeal.name }).first()).toBeVisible();
});
