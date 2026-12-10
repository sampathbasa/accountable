import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Dashboard } from '../../api/types';
import { renderWithProviders } from '../../test/utils';
import { SalesFunnel } from './SalesFunnel';

const FUNNEL: Dashboard['funnel'] = [
  { stage: 'new', value_cents: 5000000, count: 12, carried_pct: 75 },
  { stage: 'qualified', value_cents: 3750000, count: 9, carried_pct: 60 },
  { stage: 'proposal', value_cents: 2250000, count: 5, carried_pct: 40 },
  { stage: 'negotiation', value_cents: 900000, count: 2, carried_pct: 50 },
  { stage: 'won', value_cents: 45000, count: 1, carried_pct: null },
];

// jsdom does no layout. The chart sizes itself from its container's client size.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(260);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function figures() {
  const panel = screen.getByRole('region', { name: 'Sales funnel' });
  return within(panel)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

describe('SalesFunnel', () => {
  it('links its title to the deals', () => {
    renderWithProviders(<SalesFunnel funnel={FUNNEL} />);
    expect(screen.getByRole('link', { name: 'Sales funnel' })).toHaveAttribute('href', '/deals');
  });

  it('gives each stage its value, deal count and share carried on', () => {
    renderWithProviders(<SalesFunnel funnel={FUNNEL} />);
    expect(figures()).toEqual([
      'US$50k12 deals75% carried on',
      'US$37.5k9 deals60% carried on',
      'US$22.5k5 deals40% carried on',
      'US$9k2 deals50% carried on',
      'US$4501 deal',
    ]);
  });

  it('names every stage in the funnel, even a small one', () => {
    renderWithProviders(<SalesFunnel funnel={FUNNEL} />);
    const chart = screen.getByTestId('funnel-chart');
    for (const name of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won']) {
      expect(within(chart).getByText(name)).toBeInTheDocument();
    }
  });

  it('copes with a funnel that has no value yet', () => {
    const empty = FUNNEL.map((f) => ({ ...f, value_cents: 0, count: 0, carried_pct: null }));
    renderWithProviders(<SalesFunnel funnel={empty} />);
    expect(figures()).toEqual(Array(5).fill('US$00 deals'));
    expect(within(screen.getByTestId('funnel-chart')).getByText('New')).toBeInTheDocument();
  });
});
