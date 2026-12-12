import { expect, OTHER_USER, SESSION_KEY, signInAs, test } from './fixtures';
import { openRowMenu, post } from './helpers';

// R14.7, R14.8 and R12.8.
test('two people on one organization, and the sample data', async ({ page, request }) => {
  const org = await post(request, '/organizations', { name: 'Who Did This Ltd' });
  const person = await post(request, '/contacts', { name: 'Wanda Who', organization_id: org.id });
  await post(request, '/activities', {
    type: 'note',
    contact_id: person.id,
    description: 'Logged by the first person',
    occurred_at: '2026-12-01T10:00:00',
  });

  // Now as the other person.
  const alex = await signInAs(OTHER_USER);
  await page.goto('/organizations');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY, JSON.stringify(alex)]);
  await page.reload();

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('who did this');
  await openRowMenu(page, 'Who Did This Ltd');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Who Did This Ltd' });
  await edit.getByLabel('Notes').fill('Changed by Alex.');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Organization saved', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Who Did This Ltd' }).click();
  await expect(page.getByText(/Added by test@example\.com/)).toBeVisible();
  await expect(page.getByText(/Last changed by alex@example\.com/)).toBeVisible();

  await page.goto(`/contacts/${person.id}`);
  await expect(page.getByRole('region', { name: 'Timeline' }).getByText(/Added by test@example\.com/)).toBeVisible();

  // A sample record has nobody to show.
  await page.goto('/organizations');
  await page.locator('tbody tr').first().getByRole('link').first().click();
  await expect(page.getByText(/Added by Sample data/).or(page.getByText('Sample data').first())).toBeVisible();
});