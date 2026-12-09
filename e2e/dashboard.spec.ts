import { addDays, format } from 'date-fns';

import { expect, test } from './fixtures';
import { api, money, openDealWithLead } from './helpers';

test('every figure matches the API, and the charts are on the page', async ({ page, request }) => {
  const d = await api(request, '/dashboard');
  await page.goto('/');
  await expect(page.getByTestId('open-pipeline')).toContainText(money(d.open.value_cents));
  await expect(page.getByTestId('open-pipeline')).toContainText(`${d.open.count} open deals`);
  await expect(page.getByTestId('expected-revenue')).toContainText(money(d.open.expected_cents));
  await expect(page.getByTestId('won-this-month')).toContainText(money(d.won_month.value_cents));
  await expect(page.getByTestId('follow-ups-due')).toContainText(`${d.follow_ups_due.overdue} / ${d.follow_ups_due.upcoming}`);
  const total = d.months.reduce((s: number, m: any) => s + m.won_value_cents, 0);
  await expect(page.getByText(`Last 12 months. ${money(total)} in total`, { exact: true })).toBeVisible();

  const ribbon = page.getByRole('list', { name: 'Open deals by stage' });
  await expect(ribbon.getByRole('listitem')).toHaveCount(4);
  for (const r of d.ribbon) await expect(ribbon).toContainText(`${r.count} deal`);

  await expect(page.getByTestId('revenue-chart').locator('.recharts-area')).toHaveCount(2);
  await expect(page.getByTestId('won-lost-chart').locator('.recharts-bar-rectangle').first()).toBeVisible();
  await expect(page.getByTestId('funnel-chart').locator('.recharts-funnel-trapezoid')).toHaveCount(5);
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toContainText(`${d.funnel[1].carried_pct}% carried on`);
  await expect(page.getByTestId('follow-up')).toHaveCount(d.follow_ups.length);
});

test('winning a deal raises Won this month', async ({ page, request }) => {
  const before = await api(request, '/dashboard');
  const deal = await openDealWithLead(request);
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Won/ }).click();
  await expect(page.getByRole('main').getByText('Won', { exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('won-this-month')).toContainText(money(before.won_month.value_cents + deal.value_cents));
  await expect(page.getByTestId('won-this-month')).toContainText(`${before.won_month.count + 1} deals`);
});

test('a new follow-up due tomorrow appears this week, and ticking it removes it; the chips filter', async ({ page, request }) => {
  const contacts = await api<any[]>(request, '/contacts');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  await page.goto('/');
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log activity' });
  await dialog.getByLabel('Contact').selectOption(String(contacts[0].id));
  await dialog.getByLabel(/What happened/).fill('Send the revised order form.');
  await dialog.getByLabel('Follow up on').fill(tomorrow);
  await dialog.getByRole('button', { name: 'Save' }).click();

  const panel = page.getByRole('region', { name: 'Follow-ups' });
  const item = panel.getByTestId('follow-up').filter({ hasText: 'Send the revised order form.' });
  await expect(item).toBeVisible();
  const d = await api(request, '/dashboard');
  await expect(panel.getByRole('button', { name: `${d.follow_ups_due.upcoming} this week` })).toBeVisible();

  await panel.getByRole('button', { name: /overdue$/ }).click();
  await expect(panel.getByTestId('follow-up')).toHaveCount(d.follow_ups_due.overdue);
  await expect(item).toHaveCount(0);
  await panel.getByRole('button', { name: /this week$/ }).click();
  await expect(panel.getByTestId('follow-up')).toHaveCount(d.follow_ups_due.upcoming);
  await panel.getByRole('button', { name: /this week$/ }).click();
  await expect(panel.getByTestId('follow-up')).toHaveCount(d.follow_ups.length);

  await item.getByRole('checkbox').check();
  await expect(item).toHaveCount(0);
});

test('each figure links to the screen behind it', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-pipeline').click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await page.goBack();
  await page.getByTestId('expected-revenue').click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await page.goBack();
  await page.getByTestId('won-this-month').click();
  await expect(page).toHaveURL(/\/deals\?stage=won$/);
  await page.goBack();
  await page.getByTestId('follow-ups-due').click();
  await expect(page).toHaveURL(/#follow-ups$/);
  await page.getByRole('link', { name: 'Revenue won' }).click();
  await expect(page).toHaveURL(/\/deals/);
  await page.goto('/');
  await page.getByRole('list', { name: 'Open deals by stage' }).getByRole('link').first().click();
  await expect(page).toHaveURL(/\/pipeline$/);
});
