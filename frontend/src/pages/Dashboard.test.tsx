import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Activity, Dashboard as DashboardData } from '../api/types';
import { mockApi, renderWithProviders } from '../test/utils';
import { Dashboard } from './Dashboard';

const FOLLOW_UP: Activity = {
  id: 7,
  type: 'call',
  contact_id: 3,
  deal_id: null,
  description: 'Call Ada about the renewal',
  occurred_at: '2026-12-01T10:00:00',
  follow_up_date: '2026-12-10',
  done: false,
  contact_name: 'Ada Moss',
  deal_name: null,
  overdue: false,
  created_by: null,
  updated_by: null,
};

function dashboard(extra: Partial<DashboardData> = {}): DashboardData {
  return {
    today: '2026-12-09',
    open: { value_cents: 12345600, expected_cents: 4500000, count: 7 },
    won_month: { value_cents: 2500000, count: 2 },
    follow_ups_due: { overdue: 0, upcoming: 1 },
    ribbon: [{ stage: 'new', value_cents: 12345600, count: 7, expected_cents: 4500000 }],
    months: [
      { month: '2026-11', won_value_cents: 1000000, won_count: 1, lost_count: 0 },
      { month: '2026-12', won_value_cents: 2500000, won_count: 2, lost_count: 1 },
    ],
    funnel: [
      { stage: 'new', value_cents: 12345600, count: 7, carried_pct: 30 },
      { stage: 'won', value_cents: 3500000, count: 3, carried_pct: null },
    ],
    follow_ups: [FOLLOW_UP],
    recent: [{ kind: 'activity', activity: FOLLOW_UP, at: FOLLOW_UP.occurred_at }],
    ...extra,
  };
}

const FORM_LISTS = {
  'GET /api/contacts': [],
  'GET /api/deals': [],
  'GET /api/organizations': [],
};

describe('Dashboard', () => {
  it('says it is loading until the figures arrive', () => {
    mockApi({ 'GET /api/dashboard': () => new Promise(() => {}) });
    renderWithProviders(<Dashboard />);
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Loading the dashboard')).toBeInTheDocument();
  });

  it('says why the figures could not be loaded', async () => {
    mockApi({
      'GET /api/dashboard': () => ({ status: 500, body: { message: 'The database is locked' } }),
    });
    renderWithProviders(<Dashboard />);
    expect(await screen.findByText('The database is locked')).toBeInTheDocument();
  });

  it('shows the date and every panel', async () => {
    const calls = mockApi({ 'GET /api/dashboard': dashboard() });
    renderWithProviders(<Dashboard />);

    expect(await screen.findByText('Wednesday 9 December 2026')).toBeInTheDocument();
    for (const name of [
      'Summary',
      'Revenue won',
      'Sales funnel',
      'Deals won and lost',
      'Follow-ups',
      'Recent activity',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: /^Open pipeline/ })).toHaveTextContent('US$123,456');
    expect(calls).toEqual([{ method: 'GET', path: '/api/dashboard', body: undefined }]);
  });

  it('drops a follow-up from the list once it is marked done', async () => {
    const user = userEvent.setup();
    let done = false;
    const calls = mockApi({
      'GET /api/dashboard': () => ({
        body: done
          ? dashboard({ follow_ups: [], follow_ups_due: { overdue: 0, upcoming: 0 } })
          : dashboard(),
      }),
      'PATCH /api/activities/7': () => {
        done = true;
        return { body: { ...FOLLOW_UP, done: true } };
      },
    });
    renderWithProviders(<Dashboard />);

    await user.click(
      await screen.findByRole('checkbox', { name: 'Mark "Call Ada about the renewal" done' }),
    );

    expect(await screen.findByText('No follow-ups due')).toBeInTheDocument();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'GET /api/dashboard',
      'PATCH /api/activities/7',
      'GET /api/dashboard',
    ]);
  });

  it('opens the activity form from Log activity, and closes it again', async () => {
    const user = userEvent.setup();
    mockApi({ 'GET /api/dashboard': dashboard(), ...FORM_LISTS });
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'Log activity' }));
    expect(await screen.findByRole('dialog', { name: 'Log activity' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens the deal form from Add deal', async () => {
    const user = userEvent.setup();
    mockApi({ 'GET /api/dashboard': dashboard(), ...FORM_LISTS });
    renderWithProviders(<Dashboard />);

    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
