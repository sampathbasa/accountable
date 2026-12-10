import { act, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PIPELINE_KEY, usePipeline } from '../../api/pipeline';
import type { Pipeline } from '../../api/types';
import { withTotals } from '../../lib/board';
import { STAGES } from '../../lib/stages';
import { deal, makeTestClient, renderWithProviders } from '../../test/utils';
import { useMoveDeal } from './useMoveDeal';

function board(): Pipeline {
  const cards = {
    new: [
      deal(1, 'Alpha', {
        stage: 'new',
        value_cents: 100000,
        probability: 10,
        expected_cents: 10000,
      }),
    ],
    qualified: [
      deal(2, 'Beta', {
        stage: 'qualified',
        value_cents: 200000,
        probability: 25,
        expected_cents: 50000,
      }),
    ],
  } as Record<string, ReturnType<typeof deal>[]>;
  return withTotals(
    STAGES.map((stage) => {
      const list = cards[stage] ?? [];
      return {
        stage,
        cards: list,
        count: list.length,
        value_cents: list.reduce((s, d) => s + d.value_cents, 0),
        expected_cents: list.reduce((s, d) => s + d.expected_cents, 0),
        hidden_count: 0,
      };
    }),
  );
}

type Deferred = { resolve: (r: Response) => void; path: string; body: unknown };

/** fetch that holds each move until the test answers it. */
function controlledFetch() {
  const moves: Deferred[] = [];
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path.endsWith('/move')) {
        return new Promise<Response>((resolve) =>
          moves.push({ resolve, path, body: JSON.parse(String(init!.body)) }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(board()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
  return { moves, calls };
}

const ok = (id: number) =>
  new Response(JSON.stringify({ ...deal(id, 'x'), offer_customer: null }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
const refused = () =>
  new Response(JSON.stringify({ errors: { stage: 'Choose a stage' } }), {
    status: 422,
    headers: { 'Content-Type': 'application/json' },
  });

let move: ReturnType<typeof useMoveDeal>;
function Harness() {
  usePipeline(); // the board observes the query, so an invalidation refetches it
  const moveDeal = useMoveDeal();
  useEffect(() => {
    move = moveDeal;
  });
  return null;
}

function setup() {
  const client = makeTestClient();
  client.setQueryData(PIPELINE_KEY, board());
  renderWithProviders(<Harness />, { client });
  return client;
}

afterEach(() => vi.unstubAllGlobals());

describe('useMoveDeal', () => {
  it('changes the figures before the reply arrives', async () => {
    const { moves } = controlledFetch();
    const client = setup();
    act(() => move(1, 'Alpha', 'qualified', 0));
    const now = client.getQueryData<Pipeline>(PIPELINE_KEY)!;
    expect(now.columns[1].cards.map((c) => c.id)).toEqual([1, 2]);
    expect(now.columns[1].value_cents).toBe(300000);
    expect(now.open_expected_cents).toBe(25000 + 50000);
    await waitFor(() => expect(moves).toHaveLength(1));
    expect(moves[0].body).toEqual({ stage: 'qualified', index: 0 });
    await act(async () => moves[0].resolve(ok(1)));
  });

  it('reloads the board and says so when a move is refused', async () => {
    const { moves, calls } = controlledFetch();
    setup();
    act(() => move(1, 'Alpha', 'won', 0));
    await waitFor(() => expect(moves).toHaveLength(1));
    await act(async () => moves[0].resolve(refused()));
    expect(await screen.findByText("Couldn't move Alpha: Choose a stage")).toBeInTheDocument();
    await waitFor(() => expect(calls).toContain('GET /api/pipeline'));
  });

  it('sends two quick moves one at a time, in order', async () => {
    const { moves } = controlledFetch();
    setup();
    act(() => {
      move(1, 'Alpha', 'qualified', 0);
      move(2, 'Beta', 'proposal', 0);
    });
    await waitFor(() => expect(moves).toHaveLength(1));
    expect(moves[0].path).toBe('/api/deals/1/move');
    await act(async () => moves[0].resolve(ok(1)));
    await waitFor(() => expect(moves).toHaveLength(2));
    expect(moves[1].path).toBe('/api/deals/2/move');
    await act(async () => moves[1].resolve(ok(2)));
  });

  it("doesn't send a move queued behind a refused one", async () => {
    const { moves, calls } = controlledFetch();
    setup();
    act(() => {
      move(1, 'Alpha', 'qualified', 0);
      move(2, 'Beta', 'proposal', 0);
    });
    await waitFor(() => expect(moves).toHaveLength(1));
    await act(async () => moves[0].resolve(refused()));
    await screen.findByText(/Couldn't move Alpha/);
    await waitFor(() => expect(calls).toContain('GET /api/pipeline'));
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c.endsWith('/move'))).toEqual(['POST /api/deals/1/move']);
    expect(screen.queryByText(/Couldn't move Beta/)).not.toBeInTheDocument();
  });
});
