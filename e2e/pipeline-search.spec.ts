import { expect, test } from './fixtures';
import { api, boardColumn, card, dragCard, post } from './helpers';

test('with a search on, a card dropped between two visible cards stays between them', async ({ page, request }) => {
  const org = (await api<any[]>(request, '/organizations'))[0];
  const make = (name: string, stage: string) =>
    post(request, '/deals', { name, organization_id: org.id, value_cents: 100000, stage, close_date: '2027-06-01' });
  // Each add goes to the top, so Proposal starts: Zircon B, Other, Zircon A, then the rest.
  const a = await make('Zircon A', 'proposal');
  const other = await make('Unrelated deal', 'proposal');
  const b = await make('Zircon B', 'proposal');
  const c = await make('Zircon C', 'negotiation');

  await page.goto('/pipeline');
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('zircon');
  await expect(card(page, other.id)).toHaveCount(0);
  await dragCard(page, card(page, c.id), card(page, a.id));

  // Just after the visible card above it (Zircon B), so before the hidden one.
  await expect.poll(() => boardColumn(request, 'proposal').then((ids) => ids.slice(0, 4))).toEqual([b.id, c.id, other.id, a.id]);
  await page.reload();
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('zircon');
  const visible = await page
    .getByRole('region', { name: 'Proposal column' })
    .locator('[data-deal-id]')
    .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-deal-id'))));
  expect(visible).toEqual([b.id, c.id, a.id]);
});
