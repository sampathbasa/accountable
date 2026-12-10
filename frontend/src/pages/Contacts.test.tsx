import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { contact, mockApi, org, renderWithProviders } from '../test/utils';
import { Contacts } from './Contacts';

const CONTACTS = [
  contact(5, 'Ada Moss', {
    organization_id: 1,
    organization_name: 'Halvorsen Freight',
    job_title: 'Head of Operations',
    email: 'ada@halvorsen.example',
    phone: '+44 20 7946 0000',
    status: 'customer',
  }),
  contact(6, 'Bo Lind', { status: 'lead' }),
  contact(7, 'Cy Park', { status: 'qualified' }),
  contact(8, 'Di Shaw', { status: 'lead' }),
];

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(route = '/contacts', handlers: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/contacts': CONTACTS,
    'GET /api/organizations': [org(1, 'Halvorsen Freight')],
    ...handlers,
  });
  renderWithProviders(<Contacts />, { route, path: '/contacts' });
  return calls;
}

const table = () => screen.findByRole('table');
const contactNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
const tab = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name });

describe('Contacts', () => {
  it('shows each contact with an email link and their status', async () => {
    setup();
    expect(screen.getByText('Loading contacts')).toBeInTheDocument();
    await table();
    const row = screen.getByRole('row', { name: /Ada Moss/ });
    expect(within(row).getByRole('link', { name: 'Ada Moss' })).toHaveAttribute(
      'href',
      '/contacts/5',
    );
    expect(within(row).getByRole('link', { name: 'ada@halvorsen.example' })).toHaveAttribute(
      'href',
      'mailto:ada@halvorsen.example',
    );
    for (const text of ['Halvorsen Freight', 'Head of Operations', '+44 20 7946 0000', 'Customer'])
      expect(within(row).getByText(text)).toBeInTheDocument();
  });

  it('counts and filters contacts by status, in the URL', async () => {
    setup();
    await table();
    expect(tab(/^All/)).toHaveTextContent('4');
    expect(tab(/^Lead/)).toHaveTextContent('2');
    expect(tab(/^Qualified/)).toHaveTextContent('1');
    expect(tab(/^Customer/)).toHaveTextContent('1');

    await userEvent.click(tab(/^Lead/));
    expect(contactNames()).toEqual(['Bo Lind', 'Di Shaw']);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/contacts?status=lead'),
    );

    await userEvent.click(tab(/^All/));
    expect(contactNames()).toHaveLength(4);
  });

  it('reads the status filter from the URL', async () => {
    setup('/contacts?status=qualified');
    await table();
    expect(contactNames()).toEqual(['Cy Park']);
    expect(tab(/^Qualified/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('sorts by status in pipeline order rather than alphabetically', async () => {
    setup('/contacts?sort=status');
    await table();
    expect(contactNames()).toEqual(['Bo Lind', 'Di Shaw', 'Cy Park', 'Ada Moss']);
  });

  it('says when there are no contacts yet', async () => {
    setup('/contacts', { 'GET /api/contacts': [] });
    expect(await screen.findByText('No contacts yet')).toBeInTheDocument();
  });

  it('opens the add form', async () => {
    setup();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByRole('dialog', { name: 'Add contact' })).toBeInTheDocument();
  });

  it('edits a contact from its row menu', async () => {
    setup();
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Bo Lind' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Bo Lind' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Bo Lind');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a contact from its row menu', async () => {
    const calls = setup('/contacts', {
      'GET /api/contacts/6/delete-check': {
        blocked: false,
        deletes: { contacts: 0, deals: 0, activities: 2, stage_changes: 0 },
        keeps: { activities: 0 },
      },
      'DELETE /api/contacts/6': reply(204),
    });
    await table();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Bo Lind' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Bo Lind?' });
    await within(dialog).findByText('This also deletes 2 activities.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete contact' }));
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/contacts/6', body: undefined });
  });

  it('shows the error message when the contacts cannot be loaded', async () => {
    setup('/contacts', { 'GET /api/contacts': reply(500, { message: 'Database is locked' }) });
    expect(await screen.findByText('Database is locked')).toBeInTheDocument();
  });
});
