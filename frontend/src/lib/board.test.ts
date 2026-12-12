import { describe, expect, it } from 'vitest';

import cases from '../../../testdata/move-cases.json';
import type { DealRow, Pipeline } from '../api/types';
import { applyMove } from './board';
import { expectedCents, isLate } from './rules';
import { STAGES, type Stage } from './stages';

type CaseDeal = { id: number; value_cents: number; probability: number; close_date: string | null };

function row(d: CaseDeal, stage: Stage, position: number, today: string): DealRow {
  return {
    ...d,
    name: `Deal ${d.id}`,
    organization_id: 1,
    organization_name: 'Org',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    position,
    created_at: '2026-01-01T09:00:00',
    updated_at: '2026-01-01T09:00:00',
    created_by: null,
    updated_by: null,
    expected_cents: expectedCents(d.value_cents, d.probability),
    late: isLate(stage, d.close_date, today),
  };
}

function boardFrom(c: (typeof cases)[number]): Pipeline {
  const shown = c.before.shown as Partial<Record<Stage, CaseDeal[]>>;
  const hidden = c.before.hidden as Partial<Record<Stage, CaseDeal[]>>;
  const columns = STAGES.map((stage) => {
    const cards = (shown[stage] ?? []).map((d, i) => row(d, stage, i, c.today));
    return {
      stage,
      cards,
      count: cards.length,
      value_cents: cards.reduce((s, d) => s + d.value_cents, 0),
      expected_cents: cards.reduce((s, d) => s + d.expected_cents, 0),
      hidden_count: (hidden[stage] ?? []).length,
    };
  });
  const open = columns.filter((col) =>
    ['new', 'qualified', 'proposal', 'negotiation'].includes(col.stage),
  );
  return {
    columns,
    open_value_cents: open.reduce((s, col) => s + col.value_cents, 0),
    open_expected_cents: open.reduce((s, col) => s + col.expected_cents, 0),
    open_count: open.reduce((s, col) => s + col.count, 0),
  };
}

describe.each(cases)('applyMove: $name', (c) => {
  it('matches the shared case', () => {
    const before = boardFrom(c);
    const after = applyMove(before, c.move.deal_id, c.move.stage as Stage, c.move.index, c.today);
    const afterShown = c.after.shown as Partial<Record<Stage, number[]>>;

    for (const column of after.columns) {
      const expected = afterShown[column.stage];
      if (expected)
        expect(
          column.cards.map((d) => d.id),
          column.stage,
        ).toEqual(expected);
      const totals = c.totals_after.columns[column.stage];
      expect(
        [column.count, column.value_cents, column.expected_cents, column.hidden_count],
        column.stage,
      ).toEqual(totals);
    }
    const deal = after.columns.flatMap((col) => col.cards).find((d) => d.id === c.move.deal_id)!;
    expect(deal.stage).toBe(c.move.stage);
    expect(deal.probability).toBe(c.deal_after.probability);
    expect(deal.close_date).toBe(c.deal_after.close_date);
    expect(after.open_value_cents).toBe(c.totals_after.open_value_cents);
    expect(after.open_expected_cents).toBe(c.totals_after.open_expected_cents);
    expect(after.open_count).toBe(c.totals_after.open_count);
    // The board it was given is left as it was.
    expect(before).toEqual(boardFrom(c));
  });
});

describe('applyMove', () => {
  it('returns the board as it was for an unknown deal', () => {
    const board = boardFrom(cases[0]);
    expect(applyMove(board, 999, 'won', 0, cases[0].today)).toBe(board);
  });
});
