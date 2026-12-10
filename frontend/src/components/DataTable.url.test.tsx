import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Contacts } from '../pages/Contacts';
import { contact, mockApi, renderWithProviders } from '../test/utils';
import { DataTable, type ColumnSpec } from './DataTable';

interface Row {
  id: number;
  name: string;
}

const ROWS: Row[] = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Bolt' },
];
const COLUMNS: ColumnSpec<Row>[] = [{ id: 'name', header: 'Name', value: (r) => r.name }];

function setup(route: string) {
  renderWithProviders(
    <DataTable
      rows={ROWS}
      columns={COLUMNS}
      searchColumns={['name']}
      record={{ one: 'thing', many: 'things' }}
      rowHref={(r) => `/things/${r.id}`}
      rowLabel={(r) => r.name}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />,
    { route, path: '/things' },
  );
}

const location = () => screen.getByTestId('location');

describe('DataTable and the URL', () => {
  it('reads search and sort from the URL', () => {
    setup('/things?q=bol&sort=name&dir=desc');
    expect(screen.getByRole('searchbox')).toHaveValue('bol');
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });

  it('writes search and sort to the URL with replace', async () => {
    setup('/things');
    await userEvent.type(screen.getByRole('searchbox'), 'ac');
    expect(location()).toHaveTextContent('/things?q=ac');
    expect(location()).toHaveAttribute('data-type', 'REPLACE');
    await userEvent.click(screen.getByRole('button', { name: /^Name/ }));
    expect(location()).toHaveTextContent('sort=name&dir=desc');
    expect(location()).toHaveAttribute('data-type', 'REPLACE');
  });

  it('reads and writes the filter tab', async () => {
    mockApi({
      'GET /api/contacts': [
        contact(1, 'Ada', { status: 'lead' }),
        contact(2, 'Ben', { status: 'customer' }),
        contact(3, 'Cy', { status: 'customer' }),
      ],
    });
    renderWithProviders(<Contacts />, { route: '/contacts?status=customer', path: '/contacts' });
    const tabs = await screen.findByRole('group', { name: 'Status' });
    expect(within(tabs).getByRole('button', { name: /Customer/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(tabs).getByRole('button', { name: /All/ })).toHaveTextContent('3');
    expect(screen.getAllByRole('row')).toHaveLength(3);
    await userEvent.click(within(tabs).getByRole('button', { name: /Lead/ }));
    expect(location()).toHaveTextContent('/contacts?status=lead');
    expect(location()).toHaveAttribute('data-type', 'REPLACE');
    expect(screen.getAllByRole('row')).toHaveLength(2);
  });
});
