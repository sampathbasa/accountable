import { expect, seed, test } from './fixtures';
import { api, patch } from './helpers';

test('an edit survives a refresh, and the seed command brings back the sample data', async ({ page, request }) => {
  const org = (await api<any[]>(request, '/organizations'))[0];
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: `Edit ${org.name}` });
  await dialog.getByLabel(/Name/).fill('Renamed Holdings');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Renamed Holdings' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Renamed Holdings' })).toBeVisible();

  await patch(request, `/organizations/${org.id}`, { notes: 'Changed again' });
  seed(); // while the app runs
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible();
});
