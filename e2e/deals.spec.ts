import { expect, test } from './fixtures';
import { api, card, column, dragCard, openRowMenu } from './helpers';

test('add, search, sort and edit deals; the Open and Late tabs; late deals in Raspberry', async ({ page, request }) => {
  const orgs = await api<any[]>(request, '/organizations');
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await dialog.getByLabel(/^Name/).fill('Quartz reporting');
  await dialog.getByLabel(/Organization/).selectOption({ label: orgs[3].name });
  await dialog.getByLabel(/Value/).fill('42,000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Deal added', { exact: true })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search deals' }).fill('quartz');
  const row = page.locator('tbody tr');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('US$42,000');
  await expect(row).toContainText('10%');
  await expect(row).toContainText('US$4,200');

  await openRowMenu(page, 'Quartz reporting');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Quartz reporting' });
  await edit.getByLabel(/Value/).fill('50000');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('US$50,000');
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('');

  const deals = await api<any[]>(request, '/deals');
  const tabs = page.getByRole('group', { name: 'Stage' });
  await tabs.getByRole('button', { name: /^Open/ }).click();
  await expect(row).toHaveCount(deals.filter((d) => ['new', 'qualified', 'proposal', 'negotiation'].includes(d.stage)).length);
  await tabs.getByRole('button', { name: /^Late/ }).click();
  const late = deals.filter((d) => d.late);
  await expect(row).toHaveCount(late.length);
  const lateDate = row.first().locator('td').nth(7);
  await expect(lateDate.getByText('Late')).toBeVisible();
  await expect(lateDate.locator('.late')).toHaveCSS('color', 'rgb(198, 58, 92)');

  await tabs.getByRole('button', { name: /^All/ }).click();
  await page.getByRole('button', { name: /^Value/ }).click();
  const top = [...deals.map((d) => (d.name === 'Quartz reporting' ? 5_000_000 : d.value_cents))].sort((a, b) => a - b)[0];
  await expect(row.first().locator('td').nth(4)).toHaveText(`US$${(top / 100).toLocaleString('en-US')}`);
});

test('a stage change on the deal page, and a drag on the pipeline, show in the table', async ({ page, request }) => {
  const deals = await api<any[]>(request, '/deals');
  const target = deals.find((d) => d.stage === 'new' && !d.late)!;
  await page.goto(`/deals/${target.id}`);
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Proposal/ }).click();
  await expect(page.getByTestId('deal-probability')).toHaveText('50%');

  await page.goto(`/deals?q=${encodeURIComponent(target.name)}`);
  const row = page.locator('tbody tr').filter({ has: page.locator(`a[href="/deals/${target.id}"]`) });
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('50%');

  const board = await api(request, '/pipeline');
  const mover = board.columns[1].cards[0]; // top of Qualified
  await page.goto('/pipeline');
  await dragCard(page, card(page, mover.id), column(page, 'negotiation').locator('[data-deal-id]').first(), 'top');
  await expect(column(page, 'negotiation').locator(`[data-deal-id="${mover.id}"]`)).toBeVisible();
  await expect.poll(async () => (await api(request, `/deals/${mover.id}`)).stage).toBe('negotiation');

  await page.goto(`/deals?q=${encodeURIComponent(mover.name)}`);
  const moved = page.locator('tbody tr').filter({ has: page.locator(`a[href="/deals/${mover.id}"]`) });
  await expect(moved).toContainText('Negotiation');
  await expect(moved).toContainText('75%');
});
