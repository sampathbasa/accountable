import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Activity, TimelineItem } from '../api/types';
import { mockApi, renderWithProviders } from '../test/utils';
import { Timeline } from './Timeline';

function activity(id: number, at: string, extra: Partial<Activity> = {}): TimelineItem {
  return {
    kind: 'activity',
    at,
    activity: {
      id,
      type: 'call',
      contact_id: 1,
      deal_id: 2,
      description: `Activity ${id}`,
      occurred_at: at,
      follow_up_date: null,
      done: false,
      contact_name: 'Ada Moss',
      deal_name: 'Platform licence',
      overdue: false,
      created_by: null,
      updated_by: null,
      ...extra,
    },
  };
}

const ITEMS: TimelineItem[] = [
  {
    kind: 'stage_change',
    at: '2026-12-09T12:00:00',
    stage_change: {
      id: 5,
      deal_id: 2,
      deal_name: 'Platform licence',
      from_stage: 'proposal',
      to_stage: 'negotiation',
      changed_at: '2026-12-09T12:00:00',
    },
  },
  activity(1, '2026-12-08T10:00:00', { follow_up_date: '2026-12-01', overdue: true }),
  {
    kind: 'stage_change',
    at: '2026-11-01T09:00:00',
    stage_change: {
      id: 4,
      deal_id: 2,
      deal_name: 'Platform licence',
      from_stage: null,
      to_stage: 'new',
      changed_at: '2026-11-01T09:00:00',
    },
  },
];

function setup(items = ITEMS) {
  mockApi({ 'GET /api/contacts': [], 'GET /api/deals': [] });
  renderWithProviders(<Timeline items={items} show="contact" context={{ from: 'anywhere' }} />);
}

describe('Timeline', () => {
  it('says who added each activity, and Sample data for nobody', () => {
    setup([
      activity(1, '2026-12-08T10:00:00', { created_by: 'test@example.com' }),
      activity(2, '2026-12-07T10:00:00'),
    ]);
    expect(screen.getByText('Added by test@example.com')).toBeInTheDocument();
    expect(screen.getByText('Added by Sample data')).toBeInTheDocument();
  });
  it('lists items newest first as given', () => {
    setup();
    const items = within(screen.getByRole('list', { name: 'Timeline items' })).getAllByRole(
      'listitem',
    );
    expect(items.map((i) => i.textContent)).toEqual([
      expect.stringContaining('Moved from Proposal to Negotiation'),
      expect.stringContaining('Activity 1'),
      expect.stringContaining('Added at New'),
    ]);
  });

  it('gives stage changes no menu', () => {
    setup();
    const items = within(screen.getByRole('list', { name: 'Timeline items' })).getAllByRole(
      'listitem',
    );
    expect(within(items[0]).queryByRole('button', { name: /Actions/ })).not.toBeInTheDocument();
    expect(within(items[1]).getByRole('button', { name: /Actions/ })).toBeInTheDocument();
  });

  it('shows an overdue follow-up in Raspberry', () => {
    setup();
    const followUp = screen.getByText('Follow up 1 Dec 2026').closest('label')!;
    expect(followUp.className).toMatch(/overdue/);
  });

  it('says when there are no activities yet', () => {
    setup([]);
    expect(screen.getByText('No activities yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeInTheDocument();
  });
});
