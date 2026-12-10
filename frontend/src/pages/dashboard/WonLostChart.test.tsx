import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Dashboard } from '../../api/types';
import { renderWithProviders } from '../../test/utils';
import { WonLostChart } from './WonLostChart';

const MONTHS: Dashboard['months'] = [
  { month: '2026-10', won_value_cents: 0, won_count: 3, lost_count: 1 },
  { month: '2026-11', won_value_cents: 0, won_count: 0, lost_count: 2 },
  { month: '2026-12', won_value_cents: 0, won_count: 5, lost_count: 0 },
];

// jsdom does no layout. The chart sizes itself from its container's client size.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(260);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('WonLostChart', () => {
  it('links its title to the deals', () => {
    renderWithProviders(<WonLostChart months={MONTHS} />);
    expect(screen.getByRole('link', { name: 'Deals won and lost' })).toHaveAttribute(
      'href',
      '/deals',
    );
  });

  it('has a legend for won and lost', () => {
    renderWithProviders(<WonLostChart months={MONTHS} />);
    const panel = screen.getByRole('region', { name: 'Deals won and lost' });
    const legend = within(panel)
      .getAllByRole('listitem')
      .map((item) => item.textContent?.trim());
    expect(legend).toEqual(['Won', 'Lost']);
  });

  it('labels every month along the axis', () => {
    renderWithProviders(<WonLostChart months={MONTHS} />);
    const chart = screen.getByTestId('won-lost-chart');
    for (const month of ['Oct', 'Nov', 'Dec']) {
      expect(within(chart).getByText(month)).toBeInTheDocument();
    }
  });
});
