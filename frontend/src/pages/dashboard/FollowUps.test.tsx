import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Activity, Dashboard } from '../../api/types';
import { mockApi, renderWithProviders } from '../../test/utils';
import { FollowUps } from './FollowUps';

function followUp(id: number, date: string, extra: Partial<Activity> = {}): Activity {
  return {
    id,
    type: 'call',
    contact_id: null,
    deal_id: null,
    description: `Follow-up ${id}`,
    occurred_at: '2026-11-20T10:00:00',
    follow_up_date: date,
    done: false,
    contact_name: null,
    deal_name: null,
    overdue: false,
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

const FOLLOW_UPS = [
  followUp(1, '2026-12-01', {
    overdue: true,
    deal_id: 2,
    deal_name: 'Platform licence',
    contact_id: 3,
    contact_name: 'Ada Moss',
  }),
  followUp(2, '2026-12-11', { contact_id: 4, contact_name: 'Ben Ito' }),
  followUp(3, '2026-12-14', { deal_id: 5, deal_name: 'Support renewal' }),
];

function dashboard(follow_ups: Activity[] = FOLLOW_UPS): Dashboard {
  return {
    today: '2026-12-09',
    open: { value_cents: 0, expected_cents: 0, count: 0 },
    won_month: { value_cents: 0, count: 0 },
    follow_ups_due: {
      overdue: follow_ups.filter((a) => a.overdue).length,
      upcoming: follow_ups.filter((a) => !a.overdue).length,
    },
    ribbon: [],
    months: [],
    funnel: [],
    follow_ups,
    recent: [],
  };
}

function shown() {
  const panel = screen.getByRole('region', { name: 'Follow-ups' });
  return within(panel)
    .queryAllByRole('listitem')
    .map((item) => within(item).getByText(/^Follow-up \d$/).textContent);
}

describe('FollowUps', () => {
  it('lists each follow-up with its date and what it is for', () => {
    renderWithProviders(<FollowUps data={dashboard()} />);
    const [first, second, third] = screen.getAllByRole('listitem');

    expect(within(first).getByLabelText('1 Dec 2026')).toBeInTheDocument();
    expect(first).toHaveTextContent('Platform licence, Ada Moss');
    expect(within(first).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/2',
    );
    expect(within(first).getByRole('link', { name: 'Ada Moss' })).toHaveAttribute(
      'href',
      '/contacts/3',
    );
    expect(within(second).getByRole('link', { name: 'Ben Ito' })).toHaveAttribute(
      'href',
      '/contacts/4',
    );
    expect(within(third).getByRole('link', { name: 'Support renewal' })).toHaveAttribute(
      'href',
      '/deals/5',
    );
  });

  it('filters to overdue ones, and back, with the overdue count', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FollowUps data={dashboard()} />);
    const overdue = screen.getByRole('button', { name: '1 overdue' });

    await user.click(overdue);
    expect(overdue).toHaveAttribute('aria-pressed', 'true');
    expect(shown()).toEqual(['Follow-up 1']);

    await user.click(overdue);
    expect(overdue).toHaveAttribute('aria-pressed', 'false');
    expect(shown()).toEqual(['Follow-up 1', 'Follow-up 2', 'Follow-up 3']);
  });

  it('filters to the ones due this week', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FollowUps data={dashboard()} />);

    await user.click(screen.getByRole('button', { name: '1 overdue' }));
    await user.click(screen.getByRole('button', { name: '2 this week' }));

    expect(screen.getByRole('button', { name: '2 this week' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '1 overdue' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(shown()).toEqual(['Follow-up 2', 'Follow-up 3']);
  });

  it('says when a filter leaves nothing', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FollowUps data={dashboard(FOLLOW_UPS.slice(1))} />);
    await user.click(screen.getByRole('button', { name: '0 overdue' }));
    expect(screen.getByText('No follow-ups due')).toBeInTheDocument();
  });

  it('says when there are none', () => {
    renderWithProviders(<FollowUps data={dashboard([])} />);
    expect(screen.getByText('No follow-ups due')).toBeInTheDocument();
  });

  it('marks a follow-up done', async () => {
    const user = userEvent.setup();
    const calls = mockApi({ 'PATCH /api/activities/2': { ...FOLLOW_UPS[1], done: true } });
    renderWithProviders(<FollowUps data={dashboard()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Mark "Follow-up 2" done' }));

    expect(await screen.findByText('Follow-up done')).toBeInTheDocument();
    expect(calls).toEqual([{ method: 'PATCH', path: '/api/activities/2', body: { done: true } }]);
  });

  it('says why marking done failed', async () => {
    const user = userEvent.setup();
    mockApi({
      'PATCH /api/activities/2': () => ({
        status: 422,
        body: { message: 'That activity has gone' },
      }),
    });
    renderWithProviders(<FollowUps data={dashboard()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Mark "Follow-up 2" done' }));

    expect(await screen.findByText('That activity has gone')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Mark "Follow-up 2" done' })).toBeEnabled(),
    );
  });
});
