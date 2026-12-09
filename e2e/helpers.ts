import type { APIRequestContext, Locator, Page } from '@playwright/test';

import { expect } from './fixtures';

export const STAGE_LABELS: Record<string, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

/** Reads `/api/*` to compare the page's figures with the server's. */
export async function api<T = any>(request: APIRequestContext, path: string): Promise<T> {
  const r = await request.get(`/api${path}`);
  expect(r.ok(), `GET /api${path}`).toBeTruthy();
  return (await r.json()) as T;
}

export async function post<T = any>(request: APIRequestContext, path: string, body: unknown): Promise<T> {
  const r = await request.post(`/api${path}`, { data: body });
  expect(r.ok(), `POST /api${path}: ${await r.text()}`).toBeTruthy();
  return (await r.json()) as T;
}

export async function patch<T = any>(request: APIRequestContext, path: string, body: unknown): Promise<T> {
  const r = await request.patch(`/api${path}`, { data: body });
  expect(r.ok(), `PATCH /api${path}: ${await r.text()}`).toBeTruthy();
  return (await r.json()) as T;
}

export function money(cents: number): string {
  return `US$${Math.round(cents / 100).toLocaleString('en-US')}`;
}

export function card(page: Page, dealId: number): Locator {
  return page.locator(`[data-deal-id="${dealId}"]`);
}

export function column(page: Page, stage: string): Locator {
  return page.getByRole('region', { name: `${STAGE_LABELS[stage]} column` });
}

/** Ids of the cards in a column on the page, top to bottom. */
export async function columnIds(page: Page, stage: string): Promise<number[]> {
  const ids = await column(page, stage).locator('[data-deal-id]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-deal-id'))));
  return ids;
}

export async function boardColumn(request: APIRequestContext, stage: string): Promise<number[]> {
  const board = await api(request, '/pipeline');
  return board.columns.find((c: any) => c.stage === stage).cards.map((c: any) => c.id);
}

/**
 * Drags a card in small mouse steps (dnd-kit needs several moves) and drops it on the target:
 * above its middle (`top`), below its middle (`bottom`) or in the middle.
 */
export async function dragCard(page: Page, from: Locator, to: Locator, where: 'top' | 'bottom' | 'middle' = 'middle') {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const startX = a.x + a.width / 2;
  const startY = a.y + Math.min(a.height / 2, 30);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 30 });
  await page.waitForTimeout(250);
  // Cards make room while a drag is on, so aim at where the target is now. In the middle, stay:
  // the room made for the card is where it will land.
  const c = where === 'middle' ? b : ((await to.boundingBox()) ?? b);
  const endX = c.x + c.width / 2;
  const endY = where === 'top' ? c.y + 8 : where === 'bottom' ? c.y + c.height - 8 : c.y + c.height / 2;
  await page.mouse.move(endX, endY, { steps: 10 });
  await page.waitForTimeout(200);
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}

export async function openRowMenu(page: Page, rowName: string) {
  await page.getByRole('button', { name: `Actions for ${rowName}` }).click();
}

/** An open deal whose main contact is a lead, from the API. */
export async function openDealWithLead(request: APIRequestContext, skip: number[] = []) {
  const deals = await api<any[]>(request, '/deals');
  const contacts = await api<any[]>(request, '/contacts');
  const leads = new Set(contacts.filter((c) => c.status === 'lead').map((c) => c.id));
  const found = deals.find(
    (d) => ['new', 'qualified', 'proposal', 'negotiation'].includes(d.stage) && leads.has(d.main_contact_id) && !skip.includes(d.id),
  );
  expect(found, 'an open deal whose main contact is a lead').toBeTruthy();
  return found;
}
