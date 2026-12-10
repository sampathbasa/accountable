import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, org, renderWithProviders } from '../test/utils';
import { Organizations } from './Organizations';

const ORGANIZATIONS = [
  org(1, 'Halvorsen Freight', {
    website: 'halvorsen.example',
    industry: 'Logistics',
    contact_count: 3,
    open_deal_count: 2,
    open_value_cents: 4_500_000,
  }),
  org(2, 'Larkspur Academy', { industry: 'Education' }),
];

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(handlers: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/organizations': ORGANIZATIONS,
    'GET /api/organizations/industries': ['Education', 'Logistics'],
    ...handlers,
  });
  renderWithProviders(<Organizations />, { route: '/organizations', path: '/organizations' });
  return calls;
}

const table = () => screen.findByRole('table');

describe('Organizations', () => {
  it('shows each organization with its website, counts and open pipeline', async () => {
    setup();
    expect(screen.getByText('Loading organizations')).toBeInTheDocument();
    await table();
    const row = screen.getByRole('row', { name: /Halvorsen Freight/ });
    expect(within(row).getByRole('link', { name: 'Halvorsen Freight' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(row).getByRole('link', { name: 'halvorsen.example' })).toHaveAttribute(
      'href',
      'https://halvorsen.example',
    );
    for (const text of ['Logistics', '3', '2', 'US$45,000'])
      expect(within(row).getByText(text)).toBeInTheDocument();

    const other = screen.getByRole('row', { name: /Larkspur Academy/ });
    expect(within(other).getAllByRole('link')).toHaveLength(1);
    expect(within(other).getByText('US$0')).toBeInTheDocument();
  });

  it('searches by industry', async () => {
    setup();
    await table();
    await userEvent.type(screen.getByRole('searchbox'), 'educ');
    expect(screen.queryByRole('row', { name: /Halvorsen Freight/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Larkspur Academy/ })).toBeInTheDocument();
  });

  it('says when there are no organizations yet and offers to add one', async () => {
    setup({ 'GET /api/organizations': [] });
    expect(await screen.findByText('No organizations yet')).toBeInTheDocument();
    const addButtons = screen.getAllByRole('button', { name: 'Add organization' });
    await userEvent.click(addButtons[1]);
    expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();
  });

  it('edits an organization from its row menu', async () => {
    setup();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Larkspur Academy' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Larkspur Academy' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Larkspur Academy');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes an organization from its row menu', async () => {
    const calls = setup({
      'GET /api/organizations/2/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 0 },
        keeps: { activities: 0 },
      },
      'DELETE /api/organizations/2': reply(204),
    });
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Larkspur Academy' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Larkspur Academy?' });
    await within(dialog).findByText('Nothing else is deleted.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete organization' }));
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument();
    expect(calls).toContainEqual({
      method: 'DELETE',
      path: '/api/organizations/2',
      body: undefined,
    });
  });

  it('closes the delete dialog without deleting on Cancel', async () => {
    const calls = setup({
      'GET /api/organizations/2/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 0 },
        keeps: { activities: 0 },
      },
    });
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Larkspur Academy' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Larkspur Academy?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('shows the error message when the organizations cannot be loaded', async () => {
    setup({ 'GET /api/organizations': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
