import { expect, test } from './fixtures';
import { api, boardColumn, card } from './helpers';

test('move a card to another column and within its column with the keyboard', async ({ page, request }) => {
  const board = await api(request, '/pipeline');
  const mover = board.columns[0].cards[0];
  await page.goto('/pipeline');

  // Space picks it up, the right arrow moves it to Qualified, Space drops it.
  await card(page, mover.id).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await api(request, `/deals/${mover.id}`)).stage).toBe('qualified');

  // Within a column: the top Proposal card one place down.
  const proposal = await boardColumn(request, 'proposal');
  await card(page, proposal[0]).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect.poll(() => boardColumn(request, 'proposal')).toEqual([proposal[1], proposal[0], ...proposal.slice(2)]);

  // Escape cancels.
  const before = await boardColumn(request, 'negotiation');
  await card(page, before[0]).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect(await boardColumn(request, 'negotiation')).toEqual(before);
});
