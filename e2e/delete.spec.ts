import { expect, test } from './fixtures';
import { api, openRowMenu, patch, post } from './helpers';

test('deleting an organization removes its contacts and deals', async ({ page, request }) => {
  const org = await post(request, '/organizations', { name: 'Fernhill Partners' });
  const person = await post(request, '/contacts', { name: 'Olga Fernhill', organization_id: org.id });
  await post(request, '/deals', { name: 'Fernhill pilot', organization_id: org.id, value_cents: 500000, main_contact_id: person.id });

  await page.goto(`/organizations/${org.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Delete Fernhill Partners?' });
  await expect(dialog).toContainText('This also deletes 1 contact and 1 deal.');
  await dialog.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText('Organization deleted', { exact: true })).toBeVisible();

  const contacts = await api<any[]>(request, '/contacts');
  const deals = await api<any[]>(request, '/deals');
  expect(contacts.some((c) => c.name === 'Olga Fernhill')).toBe(false);
  expect(deals.some((d) => d.name === 'Fernhill pilot')).toBe(false);
});

test('a blocked organization delete names the contact and deal; fixing it lets the delete through', async ({ page, request }) => {
  const [a, b] = await Promise.all([
    post(request, '/organizations', { name: 'Ashgrove Trading' }),
    post(request, '/organizations', { name: 'Brookfield Labs' }),
  ]);
  const person = await post(request, '/contacts', { name: 'Petra Ashgrove', organization_id: a.id });
  const other = await post(request, '/contacts', { name: 'Rhys Brookfield', organization_id: b.id });
  const deal = await post(request, '/deals', { name: 'Brookfield rollout', organization_id: b.id, value_cents: 100000, main_contact_id: person.id });

  await page.goto(`/organizations/${a.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText("Ashgrove Trading can't be deleted");
  await expect(dialog.getByRole('link', { name: 'Brookfield rollout' })).toHaveAttribute('href', `/deals/${deal.id}`);
  await expect(dialog).toContainText('main contact Petra Ashgrove');
  await expect(dialog.getByRole('button', { name: /Delete/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();

  // The contact is blocked too, and lists the deal
  await page.goto(`/contacts/${person.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog').getByRole('link', { name: 'Brookfield rollout' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();

  // Change the deal's main contact, and the delete then works
  await patch(request, `/deals/${deal.id}`, { main_contact_id: other.id });
  await page.goto(`/contacts/${person.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete contact' }).click();
  await expect(page).toHaveURL(/\/contacts$/);
});

test('a deal delete keeps the contact activity, and Cancel deletes nothing', async ({ page, request }) => {
  const org = await post(request, '/organizations', { name: 'Kingsmere Supplies' });
  const person = await post(request, '/contacts', { name: 'Sanjay Kingsmere', organization_id: org.id });
  const deal = await post(request, '/deals', { name: 'Kingsmere licence', organization_id: org.id, value_cents: 100000, main_contact_id: person.id });
  await post(request, '/activities', { type: 'call', deal_id: deal.id, description: 'Walked through the quote.', occurred_at: '2026-12-01T10:00:00' });

  await page.goto('/deals?q=Kingsmere');
  await openRowMenu(page, 'Kingsmere licence');
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Delete Kingsmere licence?' });
  await expect(dialog).toContainText('1 activity stays on its contact.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  expect((await api(request, `/deals/${deal.id}`)).name).toBe('Kingsmere licence');

  await openRowMenu(page, 'Kingsmere licence');
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete deal' }).click();
  await expect(page.getByText('No deals match "Kingsmere"', { exact: true })).toBeVisible();

  await page.goto(`/contacts/${person.id}`);
  await expect(page.getByText('Walked through the quote.', { exact: true })).toBeVisible();
});
