import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Dashboard } from '../../api/types';
import { renderWithProviders } from '../../test/utils';
import { TopPanel } from './TopPanel';

function dashboard(extra: Partial<Dashboard> = {}): Dashboard {
  return {
    today: '2026-12-09',
    open: { value_cents: 12345600, expected_cents: 4500000, count: 7 },
    won_month: { value_cents: 2500000, count: 2 },
    follow_ups_due: { overdue: 4, upcoming: 6 },
    ribbon: [
      { stage: 'new', value_cents: 6000000, count: 4, expected_cents: 600000 },
      { stage: 'qualified', value_cents: 3000000, count: 1, expected_cents: 900000 },
      { stage: 'proposal', value_cents: 2345600, count: 1, expected_cents: 1172800 },
      { stage: 'negotiation', value_cents: 1000000, count: 1, expected_cents: 800000 },
    ],
    months: [],
    funnel: [],
    follow_ups: [],
    recent: [],
    ...extra,
  };
}

const figure = (name: RegExp) => screen.getByRole('link', { name });

describe('TopPanel', () => {
  it('shows the open pipeline and links to the pipeline', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    const open = figure(/^Open pipeline/);
    expect(open).toHaveTextContent('Open pipelineUS$123,4567 open deals');
    expect(open).toHaveAttribute('href', '/pipeline');
  });

  it('shows expected revenue and links to the pipeline', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    const expected = figure(/^Expected revenue/);
    expect(expected).toHaveTextContent('US$45,000');
    expect(expected).toHaveAttribute('href', '/pipeline');
  });

  it('shows revenue won this month and links to the won deals', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    const won = figure(/^Won this month/);
    expect(won).toHaveTextContent('Won this monthUS$25,0002 deals');
    expect(won).toHaveAttribute('href', '/deals?stage=won');
  });

  it('shows follow-ups overdue and due soon, linking to the list below', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    const due = figure(/^Follow-ups due/);
    expect(due).toHaveTextContent('4 / 6');
    expect(due).toHaveAttribute('href', '#follow-ups');
  });

  it('says "deal" for a single deal', () => {
    renderWithProviders(
      <TopPanel
        data={dashboard({
          open: { value_cents: 100000, expected_cents: 10000, count: 1 },
          won_month: { value_cents: 100000, count: 1 },
        })}
      />,
    );
    expect(figure(/^Open pipeline/)).toHaveTextContent('1 open deal');
    expect(figure(/^Won this month/)).toHaveTextContent(/1 deal$/);
  });
});

describe('StageRibbon', () => {
  function blocks() {
    const ribbon = screen.getByRole('list', { name: 'Open deals by stage' });
    return within(ribbon).getAllByRole('listitem');
  }

  it('has a block per open stage with its value, deals and expected revenue', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    expect(blocks().map((b) => b.textContent)).toEqual([
      'NewUS$60k4 deals, US$6k expected',
      'QualifiedUS$30k1 deal, US$9k expected',
      'ProposalUS$23.5k1 deal, US$11.7k expected',
      'NegotiationUS$10k1 deal, US$8k expected',
    ]);
  });

  it('opens the pipeline from a block', () => {
    renderWithProviders(<TopPanel data={dashboard()} />);
    for (const block of blocks()) {
      expect(within(block).getByRole('link')).toHaveAttribute('href', '/pipeline');
    }
  });

  it('still shows every stage when nothing is open', () => {
    const ribbon = dashboard().ribbon.map((r) => ({
      ...r,
      value_cents: 0,
      count: 0,
      expected_cents: 0,
    }));
    renderWithProviders(<TopPanel data={dashboard({ ribbon })} />);
    expect(blocks().map((b) => b.textContent)).toEqual([
      'NewUS$00 deals, US$0 expected',
      'QualifiedUS$00 deals, US$0 expected',
      'ProposalUS$00 deals, US$0 expected',
      'NegotiationUS$00 deals, US$0 expected',
    ]);
  });
});
