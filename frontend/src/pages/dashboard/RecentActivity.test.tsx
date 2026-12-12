import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Activity, StageChange, TimelineItem } from '../../api/types';
import type { Stage } from '../../lib/stages';
import { renderWithProviders } from '../../test/utils';
import { RecentActivity } from './RecentActivity';

function activity(id: number, at: string, extra: Partial<Activity> = {}): TimelineItem {
  return {
    kind: 'activity',
    at,
    activity: {
      id,
      type: 'call',
      contact_id: null,
      deal_id: null,
      description: `Activity ${id}`,
      occurred_at: at,
      follow_up_date: null,
      done: false,
      contact_name: null,
      deal_name: null,
      overdue: false,
      created_by: null,
      updated_by: null,
      ...extra,
    },
  };
}

function stageChange(
  id: number,
  at: string,
  from_stage: Stage | null,
  to_stage: Stage,
  extra: Partial<StageChange> = {},
): TimelineItem {
  return {
    kind: 'stage_change',
    at,
    stage_change: {
      id,
      deal_id: 9,
      deal_name: 'Platform licence',
      from_stage,
      to_stage,
      changed_at: at,
      ...extra,
    },
  };
}

const RECENT: TimelineItem[] = [
  stageChange(1, '2026-12-09T11:00:00', 'negotiation', 'won'),
  activity(1, '2026-12-09T10:30:00', {
    type: 'email',
    deal_id: 9,
    deal_name: 'Platform licence',
    contact_id: 3,
    contact_name: 'Ada Moss',
  }),
  stageChange(2, '2026-12-08T16:10:00', 'proposal', 'lost', { deal_id: 8, deal_name: 'Pilot' }),
  activity(2, '2026-12-08T09:00:00', { type: 'note', contact_id: 4, contact_name: 'Ben Ito' }),
  stageChange(3, '2026-12-01T10:05:00', null, 'new', { deal_id: 7, deal_name: 'Renewal' }),
  activity(3, '2026-11-30T15:00:00', { deal_id: 7, deal_name: 'Renewal' }),
];

function items() {
  const panel = screen.getByRole('region', { name: 'Recent activity' });
  return within(panel).getAllByRole('listitem');
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RecentActivity', () => {
  it('lists activities and stage changes in the order given, with when they happened', () => {
    renderWithProviders(<RecentActivity recent={RECENT} />);
    expect(items().map((i) => i.textContent)).toEqual([
      'Moved from Negotiation to WonPlatform licenceToday 11:00',
      'Activity 1Platform licence, Ada MossToday 10:30',
      'Moved from Proposal to LostPilotYesterday 16:10',
      'Activity 2Ben ItoYesterday 09:00',
      'Added at NewRenewal1 Dec 2026 10:05',
      'Activity 3Renewal30 Nov 2026 15:00',
    ]);
  });

  it('links each item to its deal or contact', () => {
    renderWithProviders(<RecentActivity recent={RECENT} />);
    const hrefs = items().map((item) =>
      within(item)
        .getAllByRole('link')
        .map((link) => `${link.textContent} ${link.getAttribute('href')}`),
    );
    expect(hrefs).toEqual([
      ['Platform licence /deals/9'],
      ['Platform licence /deals/9', 'Ada Moss /contacts/3'],
      ['Pilot /deals/8'],
      ['Ben Ito /contacts/4'],
      ['Renewal /deals/7'],
      ['Renewal /deals/7'],
    ]);
  });

  it('says when nothing has happened yet', () => {
    renderWithProviders(<RecentActivity recent={[]} />);
    expect(screen.getByText('Nothing has happened yet')).toBeInTheDocument();
  });
});
