// The board's instant update (plan 2.5.6). The same cases as the backend's move route
// (testdata/move-cases.json), so the two can't disagree.
import type { DealRow, Pipeline, PipelineColumn } from '../api/types';
import { expectedCents, isLate } from './rules';
import { CLOSED_STAGES, isOpenStage, USUAL_PROBABILITY, type Stage } from './stages';

function withFigures(column: PipelineColumn, cards: DealRow[]): PipelineColumn {
  return {
    ...column,
    cards,
    count: cards.length,
    value_cents: cards.reduce((sum, c) => sum + c.value_cents, 0),
    expected_cents: cards.reduce((sum, c) => sum + c.expected_cents, 0),
  };
}

export function withTotals(columns: PipelineColumn[]): Pipeline {
  const open = columns.filter((c) => isOpenStage(c.stage));
  return {
    open_value_cents: open.reduce((sum, c) => sum + c.value_cents, 0),
    open_expected_cents: open.reduce((sum, c) => sum + c.expected_cents, 0),
    open_count: open.reduce((sum, c) => sum + c.count, 0),
    columns,
  };
}

/** The deal after a stage change: usual probability, and today as close date when closed. */
export function changeStage(deal: DealRow, stage: Stage, today: string): DealRow {
  if (deal.stage === stage) return deal;
  const probability = USUAL_PROBABILITY[stage];
  const closeDate = CLOSED_STAGES.includes(stage) ? today : deal.close_date;
  return {
    ...deal,
    stage,
    probability,
    close_date: closeDate,
    expected_cents: expectedCents(deal.value_cents, probability),
    late: isLate(stage, closeDate, today),
  };
}

/**
 * Moves a card to `index` among the cards shown in `stage` (counted without the moving card),
 * applies the stage change rules and recomputes every column's figures and the board's.
 */
export function applyMove(
  board: Pipeline,
  dealId: number,
  stage: Stage,
  index: number,
  today: string,
): Pipeline {
  const from = board.columns.find((c) => c.cards.some((card) => card.id === dealId));
  if (!from) return board;
  const moving = changeStage(
    from.cards.find((card) => card.id === dealId)!,
    stage,
    today,
  );

  const columns = board.columns.map((column) => {
    let cards = column.cards.filter((card) => card.id !== dealId);
    if (column.stage === stage) {
      const at = Math.max(0, Math.min(index, cards.length));
      cards = [...cards.slice(0, at), moving, ...cards.slice(at)];
    }
    return withFigures(column, cards);
  });
  return withTotals(columns);
}
