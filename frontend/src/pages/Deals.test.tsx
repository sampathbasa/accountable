import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { contact, deal, mockApi, org, renderWithProviders } from '../test/utils';
import { Deals } from './Deals';

const DEALS = [
  deal(1, 'Platform licence', {
    organization_name: 'Halvorsen Freight',
    main_contact_id: 5,
    main_contact_name: 'Ada Moss',
    stage: 'proposal',
    value_cents: 1_200_000,
    probability: 50,
    expected_cents: 600_000,
    close_date: '2026-01-31',
    late: true,
  }),
  deal(2, 'Fleet analytics', { organization_name: 'Larkspur Academy', stage: 'new' }),
  deal(3, 'Route planner', { organization_name: 'Bolt', stage: 'won', probability: 100 }),
  deal(4, 'Depot sensors', { organization_name: 'Bolt', stage: 'lost', probability: 0 }),
];

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(route = '/deals', handlers: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/deals': DEALS,
    'GET /api/organizations': [org(1, 'Halvorsen Freight')],
    'GET /api/contacts': [contact(5, 'Ada Moss')],
    ...handlers,
  });
  renderWithProviders(<Deals />, { route, path: '/deals' });
  return calls;
}

const table = () => screen.findByRole('table');
const dealNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
const tab = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Stage' })).getByRole('button', { name });

describe('Deals', () => {
  it('shows each deal with its money, probability and close date', async () => {
    setup();
    expect(screen.getByText('Loading deals')).toBeInTheDocument();
    await table();
    const row = screen.getByRole('row', { name: /Platform licence/ });
    expect(within(row).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/1',
    );
    for (const text of [
      'Halvorsen Freight',
      'Ada Moss',
      'Proposal',
      'US$12,000',
      '50%',
      'US$6,000',
      '31 Jan 2026',
    ])
      expect(within(row).getByText(text)).toBeInTheDocument();
    expect(within(row).getByText(/Late/)).toBeInTheDocument();
  });

  it('counts the deals under each filter tab', async () => {
    setup();
    await table();
    expect(tab(/^All/)).toHaveTextContent('4');
    expect(tab(/^Open/)).toHaveTextContent('2');
    expect(tab(/^Won/)).toHaveTextContent('1');
    expect(tab(/^Late/)).toHaveTextContent('1');
    expect(tab(/^All/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters by the tab chosen and puts it in the URL', async () => {
    setup();
    await table();
    await userEvent.click(tab(/^Open/));
    expect(dealNames()).toEqual(['Fleet analytics', 'Platform licence']);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/deals?stage=open'),
    );

    await userEvent.click(tab(/^Late/));
    expect(dealNames()).toEqual(['Platform licence']);

    await userEvent.click(tab(/^Lost/));
    expect(dealNames()).toEqual(['Depot sensors']);
  });

  it('reads the filter from the URL', async () => {
    setup('/deals?stage=won');
    await table();
    expect(dealNames()).toEqual(['Route planner']);
    expect(tab(/^Won/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows every deal for an unknown filter', async () => {
    setup('/deals?stage=archived');
    await table();
    expect(dealNames()).toHaveLength(4);
  });

  it('says when there are no deals yet and offers to add one', async () => {
    setup('/deals', { 'GET /api/deals': [] });
    expect(await screen.findByText('No deals yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add deal' })).toHaveLength(2);
  });

  it('opens the add form', async () => {
    setup();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();
  });

  it('edits a deal from its row menu', async () => {
    setup();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Fleet analytics' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Fleet analytics' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a deal from its row menu, and can be cancelled', async () => {
    const calls = setup('/deals', {
      'GET /api/deals/2/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 1 },
        keeps: { activities: 0 },
      },
      'DELETE /api/deals/2': reply(204),
    });
    await table();
    const openDelete = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Actions for Fleet analytics' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog', { name: 'Delete Fleet analytics?' });
      await within(dialog).findByText(/its stage history/);
      return dialog;
    };

    await userEvent.click(within(await openDelete()).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);

    await userEvent.click(within(await openDelete()).getByRole('button', { name: 'Delete deal' }));
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/deals/2', body: undefined });
  });

  it('shows the error message when the deals cannot be loaded', async () => {
    setup('/deals', { 'GET /api/deals': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
