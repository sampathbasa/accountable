import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../test/utils';
import { DataTable, type ColumnSpec } from './DataTable';

interface Row {
  id: number;
  name: string;
  city: string | null;
  secret: string;
  amount: number | null;
}

const ROWS: Row[] = [
  { id: 1, name: 'beta', city: 'Leeds', secret: 'zebra', amount: 30 },
  { id: 2, name: 'Alpha', city: null, secret: 'xylophone', amount: null },
  { id: 3, name: 'gamma', city: 'Bath', secret: 'yak', amount: 10 },
];

const COLUMNS: ColumnSpec<Row>[] = [
  { id: 'name', header: 'Name', value: (r) => r.name, link: true },
  { id: 'city', header: 'City', value: (r) => r.city },
  { id: 'secret', header: 'Secret', value: (r) => r.secret },
  { id: 'amount', header: 'Amount', value: (r) => r.amount, kind: 'number' },
];

function setup(route = '/things', onEdit = vi.fn(), onDelete = vi.fn()) {
  renderWithProviders(
    <DataTable
      rows={ROWS}
      columns={COLUMNS}
      searchColumns={['name', 'city']}
      record={{ one: 'thing', many: 'things' }}
      rowHref={(r) => `/things/${r.id}`}
      rowLabel={(r) => r.name}
      onEdit={onEdit}
      onDelete={onDelete}
    />,
    { route, path: '/things' },
  );
  return { onEdit, onDelete };
}

function names() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

function column(index: number) {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[index].textContent);
}

describe('DataTable', () => {
  it('sorts by name, ignoring case, by default', () => {
    setup();
    expect(names()).toEqual(['Alpha', 'beta', 'gamma']);
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('searches ignoring case, only in the listed columns', async () => {
    setup();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search things' }), 'LEE');
    expect(names()).toEqual(['beta']);
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.type(screen.getByRole('searchbox'), 'zebra');
    expect(screen.getByText('No things match "zebra"')).toBeInTheDocument();
  });

  it('offers Clear search when nothing matches', async () => {
    setup();
    await userEvent.type(screen.getByRole('searchbox'), 'nothing');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(names()).toHaveLength(3);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('toggles sort with an arrow, keeping empty values last', async () => {
    setup();
    const city = screen.getByRole('button', { name: /^City/ });
    await userEvent.click(city);
    expect(column(1)).toEqual(['Bath', 'Leeds', '']);
    expect(screen.getByLabelText('sorted ascending')).toBeInTheDocument();
    await userEvent.click(city);
    expect(column(1)).toEqual(['Leeds', 'Bath', '']);
    expect(screen.getByLabelText('sorted descending')).toBeInTheDocument();
  });

  it('sorts numbers by value with empty values last', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /^Amount/ }));
    expect(column(3)).toEqual(['10', '30', '']);
    await userEvent.click(screen.getByRole('button', { name: /^Amount/ }));
    expect(column(3)).toEqual(['30', '10', '']);
  });

  it('opens the page when a row is clicked, but not from its menu', async () => {
    const { onEdit } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for beta' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(ROWS[0]);
    expect(screen.getByTestId('location')).toHaveTextContent('/things');
    expect(screen.getByTestId('location')).not.toHaveTextContent('/things/');

    await userEvent.click(screen.getByText('Leeds'));
    expect(screen.getByTestId('location')).toHaveTextContent('/things/1');
  });

  it('makes the name a real link', () => {
    setup();
    expect(screen.getByRole('link', { name: 'gamma' })).toHaveAttribute('href', '/things/3');
  });
});
