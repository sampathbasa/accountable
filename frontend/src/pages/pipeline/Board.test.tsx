import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PIPELINE_KEY, usePipeline } from '../../api/pipeline';
import type { DealRow, Pipeline } from '../../api/types';
import { withTotals } from '../../lib/board';
import { STAGE_LABELS, STAGES, type Stage } from '../../lib/stages';
import { deal, makeTestClient, mockApi, renderWithProviders } from '../../test/utils';
import { Board, dropIndex, matchesSearch } from './Board';

const COLUMN_WIDTH = 250;
const COLUMN_GAP = 50;
const CARDS_TOP = 100;
const CARD_HEIGHT = 80;
const CARD_GAP = 20;

/**
 * jsdom has no layout, and dnd-kit's keyboard sensor needs one. This lays the board out as a
 * browser would: columns side by side, each column's cards stacked from the top.
 */
function fakeLayout(this: Element): DOMRect {
  // The drag overlay sits where the card it lifted was, from its inline position.
  const overlay = this.closest<HTMLElement>('[style*="position: fixed"]');
  if (overlay) {
    const { style } = overlay;
    return new DOMRect(
      parseFloat(style.left) || 0,
      parseFloat(style.top) || 0,
      parseFloat(style.width) || 0,
      parseFloat(style.height) || 0,
    );
  }
  const section = this.closest('section');
  if (!section) return new DOMRect(0, 0, 0, 0);
  const sections = [...document.querySelectorAll('section')];
  const left = sections.indexOf(section) * (COLUMN_WIDTH + COLUMN_GAP);
  const list = section.querySelector(':scope > div');
  const slot = CARD_HEIGHT + CARD_GAP;
  if (this === list) {
    return new DOMRect(left, CARDS_TOP, COLUMN_WIDTH, Math.max(list.children.length, 1) * slot);
  }
  if (list && this.parentElement === list) {
    const at = [...list.children].indexOf(this);
    return new DOMRect(left, CARDS_TOP + at * slot, COLUMN_WIDTH, CARD_HEIGHT);
  }
  return new DOMRect(left, 0, COLUMN_WIDTH, 1000);
}

function makeBoard(cards: Partial<Record<Stage, DealRow[]>>, hidden = 0): Pipeline {
  return withTotals(
    STAGES.map((stage) => {
      const list = (cards[stage] ?? []).map((d) => ({ ...d, stage }));
      return {
        stage,
        cards: list,
        count: list.length,
        value_cents: list.reduce((s, d) => s + d.value_cents, 0),
        expected_cents: list.reduce((s, d) => s + d.expected_cents, 0),
        hidden_count: hidden,
      };
    }),
  );
}

const alpha = deal(1, 'Alpha', { organization_name: 'Acme' });
const bravo = deal(2, 'Bravo', { organization_name: 'Bolt' });
const charlie = deal(3, 'Charlie', { organization_name: 'Acme' });
const delta = deal(4, 'Delta', { organization_name: 'Cobalt' });

function sampleBoard() {
  return makeBoard({ new: [alpha, bravo, charlie], qualified: [delta] });
}

/** The board as the page shows it: from the pipeline query, so a refetch reaches it. */
function PipelineBoard({ search, onAdd }: { search: string; onAdd: (stage: Stage) => void }) {
  const { data } = usePipeline();
  return data ? <Board board={data} search={search} today="2026-12-10" onAdd={onAdd} /> : null;
}

function setup(board = sampleBoard(), search = '') {
  const calls = mockApi({
    'POST /api/deals/1/move': { ...alpha, offer_customer: null },
    'POST /api/deals/2/move': { ...bravo, offer_customer: null },
    'POST /api/deals/3/move': { ...charlie, offer_customer: null },
    'POST /api/deals/4/move': { ...delta, offer_customer: null },
  });
  const client = makeTestClient();
  client.setQueryData(PIPELINE_KEY, board);
  const onAdd = vi.fn();
  renderWithProviders(<PipelineBoard search={search} onAdd={onAdd} />, { client });
  return { calls, onAdd, client };
}

const moves = (calls: ReturnType<typeof mockApi>) =>
  calls.filter((c) => c.method === 'POST' && c.path.endsWith('/move'));

const cardFor = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });

const columnCards = (stage: string) =>
  within(screen.getByRole('region', { name: `${stage} column` }))
    .queryAllByRole('button', { name: /,/ })
    .map((b) => b.getAttribute('aria-label')!.split(',')[0]);

/** Picks the card up with Space and waits for the board to show where it will drop. */
async function pickUp(name: string) {
  cardFor(name).focus();
  await userEvent.keyboard(' ');
  await screen.findByText('Drop to move here');
  // The sensor starts listening for arrow keys on the next tick.
  await new Promise((r) => setTimeout(r, 10));
}

/** Presses a key, waits for the board to announce the result, then lets a frame pass as a person would. */
async function press(key: string, announcement: string) {
  await userEvent.keyboard(key);
  await screen.findByText(announcement);
  // The board holds its drop target for a frame after a card changes column.
  await new Promise((r) => setTimeout(r, 50));
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(fakeLayout);
});

afterEach(() => {
  // A test that fails mid-drag would leave the keyboard sensor listening to the next test.
  fireEvent.keyDown(document, { code: 'Escape' });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Board', () => {
  it('shows a column per stage with its cards in order', () => {
    setup();
    expect(
      screen.getAllByRole('region', { name: / column$/ }).map((r) => r.getAttribute('aria-label')),
    ).toEqual(STAGES.map((s) => `${STAGE_LABELS[s]} column`));
    expect(columnCards('New')).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(columnCards('Qualified')).toEqual(['Delta']);
  });

  it('shows only the cards matching the search, by deal or organization name', () => {
    setup(sampleBoard(), 'acme');
    expect(columnCards('New')).toEqual(['Alpha', 'Charlie']);
    expect(columnCards('Qualified')).toEqual([]);
  });

  it('asks for a new deal in the stage of the column', async () => {
    const { onAdd } = setup();
    await userEvent.click(screen.getByRole('button', { name: /^Add deal\s*in Proposal$/ }));
    expect(onAdd).toHaveBeenCalledWith('proposal');
  });

  it('moves a card down its column with the keyboard', async () => {
    const { calls } = setup();
    await pickUp('Alpha');
    await press('{ArrowDown}', 'Alpha is over New.');
    await press(' ', 'Alpha dropped in New.');
    await waitFor(() => expect(moves(calls)).toHaveLength(1));
    expect(moves(calls)[0]).toMatchObject({
      path: '/api/deals/1/move',
      body: { stage: 'new', index: 1 },
    });
  });

  it('moves a card to the next column with the right arrow', async () => {
    const { calls } = setup();
    await pickUp('Bravo');
    await press('{ArrowRight}', 'Bravo is over Qualified.');
    await press(' ', 'Bravo dropped in Qualified.');
    await waitFor(() => expect(moves(calls)).toHaveLength(1));
    expect(moves(calls)[0]).toMatchObject({
      path: '/api/deals/2/move',
      body: { stage: 'qualified' },
    });
  });

  it('moves a card to the previous column with the left arrow', async () => {
    const { calls } = setup();
    await pickUp('Delta');
    await press('{ArrowLeft}', 'Delta is over New.');
    await press(' ', 'Delta dropped in New.');
    await waitFor(() => expect(moves(calls)).toHaveLength(1));
    expect(moves(calls)[0]).toMatchObject({ path: '/api/deals/4/move', body: { stage: 'new' } });
  });

  it('moves a card across several columns to a closed one', async () => {
    const echo = deal(5, 'Echo', { organization_name: 'Bolt' });
    const foxtrot = deal(6, 'Foxtrot', { organization_name: 'Bolt' });
    const golf = deal(7, 'Golf', { organization_name: 'Bolt', close_date: '2026-12-01' });
    const { calls } = setup(
      makeBoard({
        new: [alpha, bravo, charlie],
        qualified: [delta],
        proposal: [echo],
        negotiation: [foxtrot],
        won: [golf],
      }),
    );
    await pickUp('Charlie');
    await press('{ArrowRight}', 'Charlie is over Qualified.');
    await press('{ArrowRight}', 'Charlie is over Proposal.');
    await press('{ArrowRight}', 'Charlie is over Negotiation.');
    await press('{ArrowRight}', 'Charlie is over Won.');
    expect(columnCards('New')).toEqual(['Alpha', 'Bravo']);
    await press(' ', 'Charlie dropped in Won.');
    await waitFor(() => expect(moves(calls)).toHaveLength(1));
    expect(moves(calls)[0]).toMatchObject({
      path: '/api/deals/3/move',
      body: { stage: 'won' },
    });
  });

  it("doesn't move past the last column", async () => {
    const { calls } = setup(makeBoard({ lost: [alpha] }));
    await pickUp('Alpha');
    await userEvent.keyboard('{ArrowRight}');
    await press(' ', 'Alpha dropped in Lost.');
    expect(moves(calls)).toEqual([]);
  });

  it("doesn't send a move when the card is dropped where it was", async () => {
    const { calls } = setup();
    await pickUp('Alpha');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{ArrowLeft}');
    await press(' ', 'Alpha dropped in New.');
    expect(screen.queryByText('Drop to move here')).not.toBeInTheDocument();
    expect(moves(calls)).toEqual([]);
  });

  it('puts the card back and sends nothing when the move is cancelled', async () => {
    const { calls } = setup();
    await pickUp('Bravo');
    await press('{ArrowRight}', 'Bravo is over Qualified.');
    await press('{Escape}', 'Move cancelled. Bravo is back where it was.');
    expect(columnCards('New')).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(columnCards('Qualified')).toEqual(['Delta']);
    expect(moves(calls)).toEqual([]);
  });

  it('with a search on, places the card among all the cards, hidden ones too', async () => {
    const { calls } = setup(sampleBoard(), 'acme');
    await pickUp('Charlie');
    await userEvent.keyboard('{ArrowUp}');
    await press(' ', 'Charlie dropped in New.');
    await waitFor(() => expect(moves(calls)).toHaveLength(1));
    // Just before Alpha, the visible card below it.
    expect(moves(calls)[0]).toMatchObject({
      path: '/api/deals/3/move',
      body: { stage: 'new', index: 0 },
    });
  });

  it('keeps showing the board as it was while a card is being dragged', async () => {
    const { client } = setup();
    await pickUp('Alpha');
    act(() =>
      client.setQueryData(PIPELINE_KEY, makeBoard({ new: [bravo, charlie], qualified: [delta] })),
    );
    expect(screen.getByText('Drop to move here')).toBeInTheDocument();
    await press('{Escape}', 'Move cancelled. Alpha is back where it was.');
    expect(columnCards('New')).toEqual(['Bravo', 'Charlie']);
  });
});

describe('matchesSearch', () => {
  it('matches the deal or organization name, ignoring case and spaces around', () => {
    expect(matchesSearch(alpha, '')).toBe(true);
    expect(matchesSearch(alpha, '  ALP ')).toBe(true);
    expect(matchesSearch(alpha, 'acme')).toBe(true);
    expect(matchesSearch(alpha, 'bolt')).toBe(false);
  });
});

describe('dropIndex', () => {
  const column = [alpha, bravo, charlie, delta];

  it('is the place in the column without a search', () => {
    expect(dropIndex(column, 3, '')).toBe(2);
  });

  it('goes just after the visible card above when cards are hidden', () => {
    // Searching "acme" shows Alpha and Charlie; Charlie dropped below Alpha lands after it.
    expect(dropIndex([alpha, charlie, bravo, delta], 3, 'acme')).toBe(1);
  });

  it('goes just before the visible card below when it is at the top', () => {
    expect(dropIndex([charlie, bravo, alpha, delta], 3, 'acme')).toBe(1);
  });

  it('keeps its place when no other card is visible', () => {
    expect(dropIndex([bravo, charlie, delta], 3, 'acme')).toBe(1);
  });
});
