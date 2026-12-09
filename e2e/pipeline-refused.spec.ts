import { expect, test } from './fixtures';
import { api, card, column, columnIds, dragCard } from './helpers';

// Chrome logs every 4xx response; this test causes one on purpose.
test.use({ expectedConsole: [/status of 422/] });

test('a refused move puts the card back and says why', async ({ page, request }) => {
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ errors: { stage: 'Choose a stage' } }) }),
  );
  const board = await api(request, '/pipeline');
  const mover = board.columns[0].cards[0];
  await page.goto('/pipeline');
  await dragCard(page, card(page, mover.id), column(page, 'qualified').locator('[data-deal-id]').first(), 'top');
  await expect(page.getByText(`Couldn't move ${mover.name}: Choose a stage`, { exact: true })).toBeVisible();
  await expect.poll(() => columnIds(page, 'new')).toEqual(board.columns[0].cards.map((c: any) => c.id));
  expect(await columnIds(page, 'qualified')).not.toContain(mover.id);
});
