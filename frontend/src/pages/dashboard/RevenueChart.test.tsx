import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Dashboard } from '../../api/types';
import { renderWithProviders } from '../../test/utils';
import { RevenueChart } from './RevenueChart';

function months(values: number[]): Dashboard['months'] {
  return values.map((won_value_cents, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    won_value_cents,
    won_count: 0,
    lost_count: 0,
  }));
}

// Jan to Dec 2026; March is the best complete month, December is in progress.
const YEAR = months([
  100000, 200000, 1250000, 300000, 0, 0, 400000, 500000, 600000, 700000, 800000, 1830000,
]);

// jsdom does no layout. The chart sizes itself from its container's client size.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RevenueChart', () => {
  it('links its title to the won deals', () => {
    renderWithProviders(<RevenueChart months={YEAR} />);
    const panel = screen.getByRole('region', { name: 'Revenue won' });
    expect(within(panel).getByRole('link', { name: 'Revenue won' })).toHaveAttribute(
      'href',
      '/deals?stage=won',
    );
  });

  it('totals the twelve months', () => {
    renderWithProviders(<RevenueChart months={YEAR} />);
    expect(screen.getByText('Last 12 months. US$66,800 in total')).toBeInTheDocument();
  });

  it('labels each month along the axis', () => {
    renderWithProviders(<RevenueChart months={YEAR} />);
    const chart = screen.getByTestId('revenue-chart');
    for (const month of ['Jan', 'Mar', 'Jun', 'Dec']) {
      expect(within(chart).getByText(month)).toBeInTheDocument();
    }
  });

  it('labels the best complete month and marks this month as so far', () => {
    renderWithProviders(<RevenueChart months={YEAR} />);
    const chart = screen.getByTestId('revenue-chart');
    expect(within(chart).getByText('US$12.5k')).toBeInTheDocument();
    expect(within(chart).getByText('So far')).toBeInTheDocument();
    // December is higher but still in progress, so it gets no value label.
    expect(within(chart).queryByText('US$18.3k')).not.toBeInTheDocument();
  });
});
