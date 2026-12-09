import type { APIRequestContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { api, boardColumn, card, column, columnIds, dragCard, money } from './helpers';

async function dragAcrossAndWithin(page: Page, request: APIRequestContext) {
  const board = await api(request, '/pipeline');
  const newCol = board.columns[0].cards;
  const mover = newCol[0];

  // Hold the reply so we can see the totals change before it arrives.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/deals/*/move', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/pipeline');
  const wonCount = column(page, 'won').locator('header');
  await expect(page.getByTestId('open-value')).toHaveText(money(board.open_value_cents));
  await dragCard(page, card(page, mover.id), column(page, 'won').locator('[data-deal-id]').first(), 'top');
  // Before the reply: the card is in Won and the open value has dropped.
  await expect(page.getByTestId('open-value')).toHaveText(money(board.open_value_cents - mover.value_cents));
  await expect(wonCount).toContainText(String(board.columns[4].count + 1));
  release();
  await expect.poll(async () => (await api(request, `/deals/${mover.id}`)).stage).toBe('won');
  const saved = await api(request, `/deals/${mover.id}`);
  expect(saved.probability).toBe(100);
  await page.unroute('**/api/deals/*/move');

  // Within a column: the third Proposal card to the top, then the top one lower.
  const proposal = await boardColumn(request, 'proposal');
  await dragCard(page, card(page, proposal[2]), card(page, proposal[0]), 'top');
  await expect.poll(() => boardColumn(request, 'proposal')).toEqual([proposal[2], proposal[0], proposal[1], ...proposal.slice(3)]);

  const now = await boardColumn(request, 'proposal');
  await dragCard(page, card(page, now[0]), card(page, now[2]), 'bottom');
  await expect.poll(() => boardColumn(request, 'proposal')).toEqual([now[1], now[2], now[0], ...now.slice(3)]);

  // A refresh keeps both places.
  const expected = await boardColumn(request, 'proposal');
  await page.reload();
  await expect.poll(() => columnIds(page, 'proposal')).toEqual(expected);
  expect(await columnIds(page, 'won')).toContain(mover.id);
}

test('drag a card to another column and within its column', async ({ page, request }) => {
  await dragAcrossAndWithin(page, request);
});

test('drag at 1280×800', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await dragAcrossAndWithin(page, request);
});
