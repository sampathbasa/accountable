import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { ContactDetail, TimelineItem } from '../api/types';
import { contact, deal, mockApi, org, renderWithProviders } from '../test/utils';
import { ContactPage } from './ContactPage';

const CALL: TimelineItem = {
  kind: 'activity',
  at: '2026-11-20T10:00:00',
  activity: {
    id: 21,
    type: 'call',
    contact_id: 5,
    deal_id: 3,
    description: 'Talked through pricing',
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

function detail(extra: Partial<ContactDetail> = {}): ContactDetail {
  return {
    ...contact(5, 'Ada Moss', {
      organization_id: 1,
      organization_name: 'Halvorsen Freight',
      job_title: 'Head of Operations',
      email: 'ada@halvorsen.example',
      phone: '+44 20 7946 0000',
      status: 'qualified',
    }),
    deals: [
      deal(3, 'Platform licence', {
        stage: 'proposal',
        value_cents: 1_200_000,
        close_date: '2026-12-31',
      }),
    ],
    timeline: [CALL],
    ...extra,
  };
}

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(handlers: Record<string, unknown> = {}, route = '/contacts/5') {
  const calls = mockApi({
    'GET /api/contacts/5': detail(),
    'GET /api/organizations': [org(1, 'Halvorsen Freight')],
    ...handlers,
  });
  renderWithProviders(<ContactPage />, { route, path: '/contacts/:id' });
  return calls;
}

const heading = () => screen.findByRole('heading', { level: 1, name: 'Ada Moss' });

describe('ContactPage', () => {
  it('shows who added and last changed it, with Sample data for nobody', async () => {
    setup({ 'GET /api/contacts/5': detail({ updated_by: 'alex@example.com' }) });
    await heading();
    expect(screen.getByText('Added by Sample data, 1 Jan 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by alex@example.com, 1 Jan 2026')).toBeInTheDocument();
  });
  it('shows the contact with links to their organization, email and deals', async () => {
    setup();
    expect(screen.getByText('Loading')).toBeInTheDocument();
    await heading();
    expect(screen.getAllByText('Head of Operations')).not.toHaveLength(0);
    expect(screen.getByText('Qualified')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Halvorsen Freight' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(screen.getByRole('link', { name: 'ada@halvorsen.example' })).toHaveAttribute(
      'href',
      'mailto:ada@halvorsen.example',
    );
    expect(screen.getByText('+44 20 7946 0000')).toBeInTheDocument();

    const deals = screen.getByRole('region', { name: 'Deals' });
    expect(within(deals).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/3',
    );
    expect(within(deals).getByText('Proposal')).toBeInTheDocument();
    expect(within(deals).getByText('US$12,000')).toBeInTheDocument();
    expect(within(deals).getByText('31 Dec 2026')).toBeInTheDocument();
  });

  it('links each timeline item to its deal', async () => {
    setup();
    await heading();
    const timeline = screen.getByRole('region', { name: 'Timeline' });
    expect(within(timeline).getByText('Talked through pricing')).toBeInTheDocument();
    expect(within(timeline).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/3',
    );
  });

  it('says Not set for missing details, and when they are on no deals', async () => {
    setup({
      'GET /api/contacts/5': detail({
        organization_id: null,
        organization_name: null,
        job_title: null,
        email: null,
        phone: null,
        deals: [],
      }),
    });
    await heading();
    expect(screen.getByText('Contact')).toBeInTheDocument();
    expect(screen.getAllByText('Not set')).toHaveLength(4);
    expect(screen.getByText("Ada Moss isn't the main contact on any deal")).toBeInTheDocument();
  });

  it('opens the edit form with the contact, and closes it', async () => {
    setup();
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Ada Moss' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Ada Moss');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes to the contacts list after a delete', async () => {
    const calls = setup({
      'GET /api/contacts/5/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 0 },
        keeps: { activities: 1 },
      },
      'DELETE /api/contacts/5': reply(204),
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ada Moss?' });
    await within(dialog).findByText(/1 activity stays on its deal/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete contact' }));
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/contacts$/));
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/contacts/5', body: undefined });
  });

  it('keeps the contact when the delete is cancelled', async () => {
    const calls = setup({
      'GET /api/contacts/5/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 0 },
        keeps: { activities: 0 },
      },
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ada Moss?' });
    await within(dialog).findByText('Nothing else is deleted.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it("says there's no such contact when the API answers 404", async () => {
    setup({ 'GET /api/contacts/5': reply(404, { message: 'Not found' }) });
    expect(await screen.findByRole('heading', { name: 'No such contact' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Contacts' })).toHaveAttribute(
      'href',
      '/contacts',
    );
  });

  it("says there's no such contact for an id that isn't a whole number", async () => {
    setup({}, '/contacts/-4');
    expect(await screen.findByRole('heading', { name: 'No such contact' })).toBeInTheDocument();
  });

  it('shows the error message for any other failure', async () => {
    setup({ 'GET /api/contacts/5': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
