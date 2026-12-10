import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { DealRow } from '../../api/types';
import { deal, renderWithProviders } from '../../test/utils';
import { DealCard } from './DealCard';

function renderCard(extra: Partial<DealRow> = {}) {
  renderWithProviders(
    <DealCard
      deal={deal(42, 'Platform licence', {
        organization_name: 'Acme',
        value_cents: 1_250_000,
        probability: 50,
        stage: 'proposal',
        ...extra,
      })}
    />,
  );
  return screen.getByRole('button', { name: 'Platform licence, Acme, US$12,500' });
}

describe('DealCard', () => {
  it('shows the value, probability, name and organization', () => {
    const card = renderCard();
    expect(within(card).getByText('US$12,500')).toBeInTheDocument();
    expect(within(card).getByText('50%')).toBeInTheDocument();
    expect(within(card).getByText('Platform licence')).toBeInTheDocument();
    expect(within(card).getByText('Acme')).toBeInTheDocument();
  });

  it('shows no close date when there is none', () => {
    const card = renderCard();
    expect(within(card).queryByText(/Close/)).not.toBeInTheDocument();
  });

  it('shows the close date of an open deal', () => {
    const card = renderCard({ close_date: '2027-01-15' });
    expect(within(card).getByText('Close 15 Jan 2027')).toBeInTheDocument();
    expect(within(card).queryByText('Late')).not.toBeInTheDocument();
  });

  it('marks a late deal', () => {
    const card = renderCard({ close_date: '2026-11-30', late: true });
    expect(within(card).getByText('Close 30 Nov 2026')).toBeInTheDocument();
    expect(within(card).getByText('Late')).toBeInTheDocument();
  });

  it('shows when a closed deal closed', () => {
    const card = renderCard({ stage: 'won', probability: 100, close_date: '2026-12-08' });
    expect(within(card).getByText('Closed 8 Dec')).toBeInTheDocument();
  });

  it("opens the deal's page when clicked", async () => {
    const card = renderCard();
    await userEvent.click(card);
    expect(screen.getByTestId('location')).toHaveTextContent('/deals/42');
  });

  it("opens the deal's page with Enter", async () => {
    const card = renderCard();
    card.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByTestId('location')).toHaveTextContent('/deals/42');
  });
});
