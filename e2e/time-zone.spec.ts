import { expect, test } from './fixtures';
import { api, post } from './helpers';

// The team is in Europe/London (playwright.config.ts) and the browser is in Auckland, which is
// half a day ahead, so any date taken from the browser's clock shows the wrong day (R1.6).
test.use({ timezoneId: 'Pacific/Auckland' });

const teamToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

test('the default time of a new activity is the team\'s today, not the browser\'s', async ({ page, request }) => {
  const person = await post(request, '/contacts', { name: 'Zone Tester' });
  await page.goto(`/contacts/${person.id}`);
  await page.getByRole('region', { name: 'Timeline' }).getByRole('button', { name: 'Log activity' }).click();
  const when = page.getByRole('dialog', { name: 'Log activity' }).getByLabel(/When/);
  await expect(when).toHaveValue(new RegExp(`^${teamToday()}T`));
});

test('the Late tab shows the deals the backend says are late', async ({ page, request }) => {
  const deals = await api<any[]>(request, '/deals');
  await page.goto('/deals');
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Late/ }).click();
  await expect(page.locator('tbody tr')).toHaveCount(deals.filter((d) => d.late).length);
});