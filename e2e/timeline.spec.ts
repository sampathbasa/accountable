import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { post } from './helpers';

async function log(page: Page, type: 'Note' | 'Call' | 'Email', text: string, when: string, followUp?: string) {
  await page.getByRole('region', { name: 'Timeline' }).getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log activity' });
  await dialog.getByRole('radio', { name: type }).click();
  await dialog.getByLabel(/What happened/).fill(text);
  await dialog.getByLabel(/When/).fill(when);
  if (followUp) await dialog.getByLabel('Follow up on').fill(followUp);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

test('log, edit and delete activities on a contact and a deal', async ({ page, request }) => {
  const org = await post(request, '/organizations', { name: 'Oakhurst Works' });
  const person = await post(request, '/contacts', { name: 'Tomas Oakhurst', organization_id: org.id });
  const deal = await post(request, '/deals', { name: 'Oakhurst analytics', organization_id: org.id, value_cents: 900000, main_contact_id: person.id });

  await page.goto(`/contacts/${person.id}`);
  await log(page, 'Note', 'Prefers email to calls.', '2026-11-02T09:15');
  await log(page, 'Call', 'Intro call. Budget confirmed.', '2026-11-20T14:30', '2026-12-31');

  await page.goto(`/deals/${deal.id}`);
  await log(page, 'Email', 'Sent the proposal.', '2026-12-01T10:05');

  // An activity logged on the deal shows on its main contact's timeline, newest first.
  // The deal was added today, so its "Added at New" is the newest item.
  await page.goto(`/contacts/${person.id}`);
  const items = page.getByRole('list', { name: 'Timeline items' }).getByRole('listitem');
  await expect(items.filter({ hasText: 'Sent the proposal.' })).toBeVisible();
  const texts = await items.allTextContents();
  const order = ['Added at New', 'Sent the proposal.', 'Intro call.', 'Prefers email'].map((t) => texts.findIndex((x) => x.includes(t)));
  expect(order.every((i) => i >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await expect(items.filter({ hasText: 'Intro call.' })).toContainText('Follow up 31 Dec 2026');

  // A stage change appears and has no menu
  const added = items.filter({ hasText: 'Added at New' });
  await expect(added.getByRole('button', { name: /Actions/ })).toHaveCount(0);

  // Edit
  await page.getByRole('button', { name: 'Actions for Prefers email to calls.' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit activity' });
  await edit.getByLabel(/What happened/).fill('Prefers email to calls, mornings only.');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(items.filter({ hasText: 'mornings only' })).toBeVisible();

  // Mark the follow-up done
  await items.filter({ hasText: 'Intro call.' }).getByRole('checkbox').check();
  await expect(items.filter({ hasText: 'Intro call.' }).getByRole('checkbox')).toBeChecked();

  // Delete
  await page.getByRole('button', { name: /Actions for Prefers email/ }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByText('Activity deleted', { exact: true })).toBeVisible();
  await expect(items.filter({ hasText: 'mornings only' })).toHaveCount(0);

  // The deal's own timeline has its stage change too
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: /^Qualified/ }).click();
  await expect(page.getByRole('list', { name: 'Timeline items' })).toContainText('Moved from New to Qualified');
});
