import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { DealDetail, DealSaved, TimelineItem } from '../api/types';
import { contact, deal, mockApi, org, renderWithProviders } from '../test/utils';
import { DealPage } from './DealPage';

const NOTE: TimelineItem = {
  kind: 'activity',
  at: '2026-11-20T10:00:00',
  activity: {
    id: 11,
    type: 'note',
    contact_id: 5,
    deal_id: 3,
    description: 'Sent the proposal',
    occurred_at: '2026-11-20T10:00:00',
    follow_up_date: null,
    done: false,
    contact_name: 'Ada Moss',
    deal_name: 'Platform licence',
    overdue: false,
    created_by: null,
    updated_by: null,
  },
};

const ROW = deal(3, 'Platform licence', {
  organization_id: 1,
  organization_name: 'Halvorsen Freight',
  main_contact_id: 5,
  main_contact_name: 'Ada Moss',
  value_cents: 1_200_000,
  probability: 50,
  expected_cents: 600_000,
  stage: 'proposal',
  close_date: '2026-12-31',
});

function detail(extra: Partial<DealDetail> = {}): DealDetail {
  return {
    ...ROW,
    timeline: [NOTE],
    ...extra,
  };
}

function saved(extra: Partial<DealSaved> = {}): DealSaved {
  return { ...ROW, offer_customer: null, ...extra };
}

function setup(handlers: Record<string, unknown> = {}, route = '/deals/3') {
  const calls = mockApi({
    'GET /api/deals/3': detail(),
    'GET /api/organizations': [org(1, 'Halvorsen Freight')],
    'GET /api/contacts': [contact(5, 'Ada Moss', { organization_id: 1 })],
    'GET /api/deals': [],
    ...handlers,
  });
  renderWithProviders(<DealPage />, { route, path: '/deals/:id' });
  return calls;
}

const reply = (status: number, body?: unknown) => () => ({ status, body });
const heading = () => screen.findByRole('heading', { level: 1, name: 'Platform licence' });
const location = () => screen.getByTestId('location');

describe('DealPage', () => {
  it('shows who added and last changed it, and who added each activity', async () => {
    setup({
      'GET /api/deals/3': detail({
        created_by: 'test@example.com',
        updated_by: 'alex@example.com',
      }),
    });
    await heading();
    expect(screen.getByText('Added by test@example.com, 1 Jan 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by alex@example.com, 1 Jan 2026')).toBeInTheDocument();
    const timeline = screen.getByRole('region', { name: 'Timeline' });
    expect(within(timeline).getByText('Added by Sample data')).toBeInTheDocument();
  });
  it('shows the deal, its links and its timeline', async () => {
    setup();
    expect(screen.getByText('Loading')).toBeInTheDocument();
    await heading();
    expect(screen.getByRole('link', { name: 'Halvorsen Freight' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    // The main contact in the details, and the timeline's note about them.
    const contactLinks = screen.getAllByRole('link', { name: 'Ada Moss' });
    expect(contactLinks).toHaveLength(2);
    for (const link of contactLinks) expect(link).toHaveAttribute('href', '/contacts/5');
    expect(screen.getByText('US$12,000')).toBeInTheDocument();
    expect(screen.getByText('US$6,000')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('31 Dec 2026')).toBeInTheDocument();
    const stages = screen.getByRole('group', { name: 'Stage' });
    expect(within(stages).getByRole('button', { pressed: true })).toHaveTextContent(
      'Proposal (current stage)',
    );
    const timeline = screen.getByRole('region', { name: 'Timeline' });
    expect(within(timeline).getByText('Sent the proposal')).toBeInTheDocument();
  });

  it('says Not set for a missing main contact and close date', async () => {
    setup({
      'GET /api/deals/3': detail({
        main_contact_id: null,
        main_contact_name: null,
        close_date: null,
      }),
    });
    await heading();
    expect(screen.getAllByText('Not set')).toHaveLength(2);
  });

  it('moves the deal when a stage is chosen', async () => {
    const calls = setup({ 'PATCH /api/deals/3': saved({ stage: 'negotiation' }) });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Negotiation' }));
    expect(await screen.findByText('Moved to Negotiation')).toBeInTheDocument();
    expect(calls).toContainEqual({
      method: 'PATCH',
      path: '/api/deals/3',
      body: { stage: 'negotiation' },
    });
  });

  it('offers to make the main contact a customer when the deal is won', async () => {
    const calls = setup({
      'PATCH /api/deals/3': saved({ stage: 'won', offer_customer: contact(5, 'Ada Moss') }),
      'PATCH /api/contacts/5': contact(5, 'Ada Moss', { status: 'customer' }),
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Won' }));
    const offer = await screen.findByRole('button', { name: 'Make Ada Moss a customer' });
    // Radix counts a new toast a moment after it renders, and until then its area ignores clicks.
    await waitFor(() => userEvent.click(offer));
    expect(await screen.findByText('Ada Moss is now a customer')).toBeInTheDocument();
    expect(calls).toContainEqual({
      method: 'PATCH',
      path: '/api/contacts/5',
      body: { status: 'customer' },
    });
  });

  it('says why a stage change failed', async () => {
    setup({
      'PATCH /api/deals/3': reply(409, { message: 'This deal was deleted' }),
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Lost' }));
    expect(await screen.findByText('This deal was deleted')).toBeInTheDocument();
  });

  it('opens the edit form with the deal, and closes it', async () => {
    setup();
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Platform licence' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Platform licence');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes to the deals list after a delete', async () => {
    const calls = setup({
      'GET /api/deals/3/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 1, stage_changes: 2 },
        keeps: { activities: 0 },
      },
      'DELETE /api/deals/3': reply(204),
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Platform licence?' });
    await within(dialog).findByText(/This also deletes 1 activity and its stage history/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete deal' }));
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument();
    await waitFor(() => expect(location()).toHaveTextContent(/^\/deals$/));
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/deals/3', body: undefined });
  });

  it("says there's no such deal when the API answers 404", async () => {
    setup({ 'GET /api/deals/3': reply(404, { message: 'Not found' }) });
    expect(await screen.findByRole('heading', { name: 'No such deal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Deals' })).toHaveAttribute('href', '/deals');
  });

  it.each(['/deals/abc', '/deals/0', '/deals/2.5'])(
    "says there's no such deal at %s",
    async (route) => {
      setup({}, route);
      expect(await screen.findByRole('heading', { name: 'No such deal' })).toBeInTheDocument();
    },
  );

  it("says there's no such deal when the API rejects the id with 422", async () => {
    setup({ 'GET /api/deals/3': reply(422, { message: 'Invalid id' }) });
    expect(await screen.findByRole('heading', { name: 'No such deal' })).toBeInTheDocument();
  });

  it('shows the error message for any other failure', async () => {
    setup({ 'GET /api/deals/3': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
