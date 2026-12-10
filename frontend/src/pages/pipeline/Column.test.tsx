import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { DealRow } from '../../api/types';
import { STAGE_LABELS, type Stage } from '../../lib/stages';
import { deal, renderWithProviders } from '../../test/utils';
import { Column } from './Column';

interface Options {
  cards?: DealRow[];
  hiddenCount?: number;
  onAdd?: (stage: Stage) => void;
}

function renderColumn(
  stage: Stage,
  { cards = [], hiddenCount = 0, onAdd = vi.fn() }: Options = {},
) {
  renderWithProviders(
    <Column
      stage={stage}
      cards={cards}
      count={7}
      valueCents={1_250_000}
      expectedCents={312_500}
      hiddenCount={hiddenCount}
      today="2026-12-10"
      onAdd={onAdd}
    />,
  );
  return screen.getByRole('region', { name: `${STAGE_LABELS[stage]} column` });
}

describe('Column', () => {
  it('heads an open column with its stage, count, value and expected revenue', () => {
    const column = renderColumn('proposal');
    expect(within(column).getByRole('heading', { name: 'Proposal' })).toBeInTheDocument();
    expect(within(column).getByLabelText('7 deals')).toHaveTextContent('7');
    expect(within(column).getByText('US$12.5k')).toBeInTheDocument();
    expect(within(column).getByText('US$3.1k expected')).toBeInTheDocument();
  });

  it('shows its cards in the order given', () => {
    const column = renderColumn('new', {
      cards: [deal(2, 'Second'), deal(1, 'First')],
    });
    expect(
      within(column)
        .getAllByRole('button', { name: /,/ })
        .map((card) => card.getAttribute('aria-label')),
    ).toEqual(['Second, Org, US$1,000', 'First, Org, US$1,000']);
  });

  it('adds a deal in its own stage', async () => {
    const onAdd = vi.fn();
    const column = renderColumn('negotiation', { onAdd });
    // jsdom's name drops the space before the visually hidden part.
    await userEvent.click(
      within(column).getByRole('button', { name: /^Add deal\s*in Negotiation$/ }),
    );
    expect(onAdd).toHaveBeenCalledWith('negotiation');
  });

  it('has no Add deal button on a closed column, and says it covers the last 90 days', () => {
    const column = renderColumn('won');
    expect(within(column).queryByRole('button', { name: /Add deal/ })).not.toBeInTheDocument();
    expect(within(column).getByText('Last 90 days')).toBeInTheDocument();
    expect(within(column).queryByText(/expected/)).not.toBeInTheDocument();
  });

  it('links a closed column to the deals it hides', () => {
    const column = renderColumn('lost', { hiddenCount: 3 });
    expect(column).toHaveTextContent('3 more are in Deals');
    expect(within(column).getByRole('link', { name: 'Deals' })).toHaveAttribute(
      'href',
      '/deals?stage=lost',
    );
  });

  it('says "is" for one hidden deal', () => {
    const column = renderColumn('won', { hiddenCount: 1 });
    expect(column).toHaveTextContent('1 more is in Deals');
  });

  it('gives the cut-off date when a closed column hides nothing', () => {
    const column = renderColumn('won');
    expect(column).toHaveTextContent('Closed before 11 Sep: see Deals');
    expect(within(column).getByRole('link', { name: 'Deals' })).toHaveAttribute(
      'href',
      '/deals?stage=won',
    );
  });
});
