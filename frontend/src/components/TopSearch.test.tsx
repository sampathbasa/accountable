import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SearchResults } from '../api/search';
import { mockApi, renderWithProviders } from '../test/utils';
import { TopSearch } from './TopSearch';

const EMPTY: SearchResults = {
  organizations: { total: 0, items: [] },
  contacts: { total: 0, items: [] },
  deals: { total: 0, items: [] },
};

const MIXED: SearchResults = {
  organizations: { total: 1, items: [{ id: 1, name: 'Acme Corp', industry: 'Software' }] },
  contacts: {
    total: 1,
    items: [{ id: 2, name: 'Jo Acme', organization_name: 'Bolt Ltd' }],
  },
  deals: {
    total: 1,
    items: [{ id: 3, name: 'Acme renewal', organization_name: 'Acme Corp', stage: 'proposal' }],
  },
};

const NO_MATCH = 'No organizations, contacts or deals match \u201Czzz\u201D';

const box = () => screen.getByRole('combobox');
const location = () => screen.getByTestId('location');
const options = () => screen.getAllByRole('option');
const press = (key: string) => fireEvent.keyDown(box(), { key });

async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Types into the focused box and lets the typing delay pass. */
async function type(text: string) {
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: text } });
  await pass(150);
}

/** Types and waits for the results to show. */
async function search(text: string) {
  await type(text);
  return screen.findAllByRole('option');
}

function setup(reply: SearchResults = MIXED) {
  const calls = mockApi({ 'GET /api/search?q=acme': reply, 'GET /api/search?q=zzz': EMPTY });
  renderWithProviders(<TopSearch />);
  return calls;
}

// Only the typing delay is faked; the clock still moves so replies arrive and waits work.
beforeEach(() =>
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true }),
);
afterEach(() => vi.useRealTimers());

describe('TopSearch', () => {
  it('is an empty search combobox with a placeholder', () => {
    setup();
    expect(box()).toHaveValue('');
    expect(box()).toHaveAttribute('placeholder', 'Search organizations, contacts and deals');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveAttribute(
      'aria-controls',
      screen.getByRole('listbox', { hidden: true }).id,
    );
  });

  it('asks nothing under 2 characters, spaces excluded', async () => {
    const calls = setup();
    await type(' a ');
    await pass(200);
    expect(calls).toHaveLength(0);
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('makes one request once typing stops', async () => {
    const calls = setup();
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: 'ac' } });
    await pass(100);
    fireEvent.change(box(), { target: { value: 'acm' } });
    await pass(100);
    fireEvent.change(box(), { target: { value: 'acme' } });
    await pass(100);
    expect(calls).toHaveLength(0);
    await search('acme');
    expect(calls.map((c) => c.path)).toEqual(['/api/search?q=acme']);
  });

  it('shows the groups in order, with the second line and the stage badge', async () => {
    setup();
    const [org, person, deal] = await search('acme');
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    const groups = screen
      .getAllByRole('group')
      .map((group) => group.getAttribute('aria-labelledby'));
    expect(groups.map((id) => document.getElementById(id ?? '')?.textContent)).toEqual([
      'Organizations',
      'Contacts',
      'Deals',
    ]);
    expect(org).toHaveTextContent('Acme CorpSoftware');
    expect(person).toHaveTextContent('Jo AcmeBolt Ltd');
    expect(deal).toHaveTextContent('Acme renewalAcme CorpProposal');
    expect(within(person).getByText('Acme').tagName).toBe('STRONG');
  });

  it('hides empty groups and empty second lines', async () => {
    setup({
      ...EMPTY,
      contacts: { total: 1, items: [{ id: 2, name: 'Jo Acme', organization_name: null }] },
    });
    const [person] = await search('acme');
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(person).toHaveTextContent(/^Jo Acme$/);
  });

  it('links to the table with the search when a group has more than 5', async () => {
    const items = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Acme ${id}`, industry: null }));
    setup({ ...EMPTY, organizations: { total: 8, items } });
    await search('acme');
    fireEvent.click(screen.getByRole('option', { name: 'Show all 8 in Organizations' }));
    expect(location()).toHaveTextContent('/organizations?q=acme');
  });

  it('moves with the arrows and closes with Escape', async () => {
    setup();
    await search('acme');
    press('ArrowDown');
    press('ArrowDown');
    expect(options()[1]).toHaveAttribute('aria-selected', 'true');
    expect(box()).toHaveAttribute('aria-activedescendant', options()[1].id);
    press('ArrowUp');
    expect(options()[0]).toHaveAttribute('aria-selected', 'true');
    press('Escape');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveValue('acme');
  });

  it('opens the chosen result with Enter and empties the box', async () => {
    setup();
    await search('acme');
    press('ArrowUp');
    press('Enter');
    expect(location()).toHaveTextContent('/deals/3');
    expect(box()).toHaveValue('');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens a clicked result', async () => {
    setup();
    const [, person] = await search('acme');
    fireEvent.click(person);
    expect(location()).toHaveTextContent('/contacts/2');
    expect(box()).toHaveValue('');
  });

  it('says when nothing matches', async () => {
    setup();
    await type('zzz');
    expect(await screen.findByRole('status')).toHaveTextContent(NO_MATCH);
  });

  it('closes when the box loses focus', async () => {
    setup();
    await search('acme');
    fireEvent.blur(box());
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('drops a slow reply for older text', async () => {
    let release = () => {};
    const slow = new Promise<void>((resolve) => (release = resolve));
    mockApi({
      'GET /api/search?q=ac': async () => {
        await slow;
        return { body: MIXED };
      },
      'GET /api/search?q=zzz': EMPTY,
    });
    renderWithProviders(<TopSearch />);
    await type('ac');
    await type('zzz');
    expect(await screen.findByRole('status')).toHaveTextContent(NO_MATCH);
    release();
    await pass(50);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(NO_MATCH);
  });
});
