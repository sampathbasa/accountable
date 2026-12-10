import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { contact, deal, mockApi, renderWithProviders } from '../test/utils';
import { ActivityForm, type ActivityContext } from './ActivityForm';

const DEALS = [
  deal(1, 'Platform licence', { organization_name: 'Acme' }),
  deal(2, 'Fleet analytics', { organization_name: 'Bolt' }),
];

async function setup(context: ActivityContext, handlers: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/contacts': [contact(1, 'Ada Moss'), contact(2, 'Ben Fry')],
    'GET /api/deals': DEALS,
    ...handlers,
  });
  const onOpenChange = vi.fn();
  renderWithProviders(<ActivityForm open onOpenChange={onOpenChange} context={context} />);
  await screen.findByRole('button', { name: 'Save' });
  return { calls, onOpenChange };
}

describe('ActivityForm', () => {
  it('shows Done only when there is a follow-up date', async () => {
    await setup({ from: 'anywhere' });
    expect(screen.queryByLabelText('Follow-up done')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Follow up on'), '2026-12-12');
    expect(screen.getByLabelText('Follow-up done')).toBeInTheDocument();
  });

  it("from a contact, offers only that contact's deals", async () => {
    await setup({ from: 'contact', contactId: 1, contactName: 'Ada Moss', deals: [DEALS[1]] });
    expect(screen.getByText('Ada Moss')).toBeInTheDocument();
    expect(screen.queryByLabelText('Contact')).not.toBeInTheDocument();
    const options = within(screen.getByLabelText('Deal'))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options).toEqual(['No deal', 'Fleet analytics, Bolt']);
  });

  it('needs at least one of contact and deal', async () => {
    const { calls } = await setup({ from: 'anywhere' });
    await userEvent.type(screen.getByLabelText(/What happened/), 'Called them');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a contact or a deal')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('from a deal, fixes the deal and starts with its main contact', async () => {
    const theDeal = deal(1, 'Platform licence', {
      main_contact_id: 2,
      main_contact_name: 'Ben Fry',
    });
    const { calls, onOpenChange } = await setup(
      { from: 'deal', deal: theDeal },
      { 'POST /api/activities': { status: 201, body: {} } },
    );
    expect(screen.getByText('Platform licence')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Ben Fry' });
    expect(screen.getByLabelText('Contact')).toHaveValue('2');
    await userEvent.click(screen.getByRole('radio', { name: 'Call' }));
    await userEvent.type(screen.getByLabelText(/What happened/), 'Agreed the licence count.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const body = calls.find((c) => c.method === 'POST')!.body as Record<string, unknown>;
    expect(body).toMatchObject({
      type: 'call',
      contact_id: 2,
      deal_id: 1,
      description: 'Agreed the licence count.',
      follow_up_date: null,
      done: false,
    });
  });
});
