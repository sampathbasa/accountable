import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { OrganizationDetail } from '../api/types';
import { contact, deal, mockApi, org, renderWithProviders } from '../test/utils';
import { OrganizationPage } from './OrganizationPage';

function detail(extra: Partial<OrganizationDetail> = {}): OrganizationDetail {
  const base = org(1, 'Halvorsen Freight', {
    website: 'halvorsen.example',
    industry: 'Logistics',
    notes: 'Prefers calls in the morning',
    created_at: '2026-03-14T09:00:00',
  });
  return {
    ...base,
    contacts: [contact(5, 'Ada Moss', { job_title: 'Head of Operations', status: 'customer' })],
    deals: [
      deal(3, 'Platform licence', {
        stage: 'negotiation',
        value_cents: 1_200_000,
        close_date: '2026-01-31',
        late: true,
      }),
    ],
    ...extra,
  };
}

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(handlers: Record<string, unknown> = {}, route = '/organizations/1') {
  const calls = mockApi({
    'GET /api/organizations/1': detail(),
    'GET /api/organizations': [org(1, 'Halvorsen Freight')],
    'GET /api/organizations/industries': ['Logistics'],
    'GET /api/contacts': [],
    ...handlers,
  });
  renderWithProviders(<OrganizationPage />, { route, path: '/organizations/:id' });
  return calls;
}

const heading = () => screen.findByRole('heading', { level: 1, name: 'Halvorsen Freight' });

describe('OrganizationPage', () => {
  it('shows the organization with its details', async () => {
    setup();
    expect(screen.getByText('Loading')).toBeInTheDocument();
    await heading();
    const website = screen.getByRole('link', { name: 'halvorsen.example' });
    expect(website).toHaveAttribute('href', 'https://halvorsen.example');
    expect(website).toHaveAttribute('target', '_blank');
    expect(screen.getAllByText('Logistics')).toHaveLength(2);
    expect(screen.getByText('Prefers calls in the morning')).toBeInTheDocument();
    expect(screen.getByText('14 Mar 2026')).toBeInTheDocument();
  });

  it('shows who added and last changed it', async () => {
    setup({
      'GET /api/organizations/1': detail({
        created_by: 'test@example.com',
        updated_by: 'alex@example.com',
        updated_at: '2026-12-08T16:40:00',
      }),
    });
    await heading();
    expect(screen.getByText('Added by test@example.com, 14 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by alex@example.com, 8 Dec 2026')).toBeInTheDocument();
  });

  it('lists its contacts and deals with links to them', async () => {
    setup();
    await heading();
    const contacts = screen.getByRole('region', { name: 'Contacts' });
    expect(within(contacts).getByRole('link', { name: 'Ada Moss' })).toHaveAttribute(
      'href',
      '/contacts/5',
    );
    expect(within(contacts).getByText('Head of Operations')).toBeInTheDocument();
    expect(within(contacts).getByText('Customer')).toBeInTheDocument();

    const deals = screen.getByRole('region', { name: 'Deals' });
    expect(within(deals).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/3',
    );
    expect(within(deals).getByText('Negotiation')).toBeInTheDocument();
    expect(within(deals).getByText('US$12,000')).toBeInTheDocument();
    expect(within(deals).getByText('31 Jan 2026')).toBeInTheDocument();
    expect(within(deals).getByText(/Late/)).toBeInTheDocument();
  });

  it('says when it has no contacts, deals or details yet', async () => {
    setup({
      'GET /api/organizations/1': detail({
        website: null,
        industry: null,
        notes: null,
        contacts: [],
        deals: [],
      }),
    });
    await heading();
    expect(screen.getByText('Organization')).toBeInTheDocument();
    expect(screen.getAllByText('Not set')).toHaveLength(3);
    expect(screen.getByText('No contacts yet')).toBeInTheDocument();
    expect(screen.getByText('No deals yet')).toBeInTheDocument();
  });

  it('opens the edit form with the organization, and closes it', async () => {
    setup();
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Halvorsen Freight' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Halvorsen Freight');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a contact to this organization and lists it', async () => {
    let added = false;
    const calls = setup({
      'GET /api/organizations/1': () => ({
        body: detail(added ? { contacts: [contact(6, 'Bo Lind', { organization_id: 1 })] } : {}),
      }),
      'POST /api/contacts': () => {
        added = true;
        return { body: contact(6, 'Bo Lind', { organization_id: 1 }) };
      },
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' });
    await within(dialog).findByRole('option', { name: 'Halvorsen Freight' });
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Bo Lind');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact added')).toBeInTheDocument();
    const contacts = screen.getByRole('region', { name: 'Contacts' });
    expect(await within(contacts).findByRole('link', { name: 'Bo Lind' })).toBeInTheDocument();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: 'POST',
        path: '/api/contacts',
        body: expect.objectContaining({ name: 'Bo Lind', organization_id: 1 }),
      }),
    );
  });

  it('opens the deal form from Add deal', async () => {
    setup();
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    await userEvent.keyboard('{Escape}');
    expect(dialog).not.toBeInTheDocument();
  });

  it('goes to the organizations list after a delete', async () => {
    const calls = setup({
      'GET /api/organizations/1/delete-check': {
        blocked: false,
        deletes: { contacts: 1, deals: 1, activities: 0, stage_changes: 0 },
        keeps: { activities: 0 },
      },
      'DELETE /api/organizations/1': reply(204),
    });
    await heading();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Halvorsen Freight?' });
    await within(dialog).findByText('This also deletes 1 contact and 1 deal.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete organization' }));
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/organizations$/),
    );
    expect(calls).toContainEqual({
      method: 'DELETE',
      path: '/api/organizations/1',
      body: undefined,
    });
  });

  it("says there's no such organization when the API answers 404", async () => {
    setup({ 'GET /api/organizations/1': reply(404, { message: 'Not found' }) });
    expect(
      await screen.findByRole('heading', { name: 'No such organization' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Organizations' })).toHaveAttribute(
      'href',
      '/organizations',
    );
  });

  it('shows the error message for any other failure', async () => {
    setup({ 'GET /api/organizations/1': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
