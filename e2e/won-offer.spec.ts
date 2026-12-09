import { expect, test } from './fixtures';
import { api, card, column, dragCard, openDealWithLead } from './helpers';

test('winning a deal offers to make its lead a customer; nothing changes without the click', async ({ page, request }) => {
  const first = await openDealWithLead(request);
  await page.goto('/pipeline');
  await dragCard(page, card(page, first.id), column(page, 'won').locator('[data-deal-id]').first(), 'top');
  const offer = page.getByText(`${first.name} is won. Make ${first.main_contact_name} a customer?`, { exact: true });
  await expect(offer).toBeVisible();
  await page.getByRole('button', { name: `Make ${first.main_contact_name} a customer` }).click();
  await expect(page.getByText(`${first.main_contact_name} is now a customer`, { exact: true })).toBeVisible();
  expect((await api(request, `/contacts/${first.main_contact_id}`)).status).toBe('customer');

  // Another deal, won from its page; the offer is closed instead.
  const second = await openDealWithLead(request, [first.id]);
  await page.goto(`/deals/${second.id}`);
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Won/ }).click();
  const offer2 = page.getByRole('listitem').filter({ hasText: `Make ${second.main_contact_name} a customer?` });
  await expect(offer2).toBeVisible();
  await offer2.getByRole('button', { name: 'Close message' }).click();
  await expect(offer2).toHaveCount(0);
  expect((await api(request, `/contacts/${second.main_contact_id}`)).status).toBe('lead');
});
