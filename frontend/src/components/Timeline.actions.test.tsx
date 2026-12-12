import { useQuery } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { api } from '../api/client';
import type { Activity, StageChange, TimelineItem } from '../api/types';
import { mockApi, renderWithProviders } from '../test/utils';
import { Timeline } from './Timeline';

function activity(id: number, extra: Partial<Activity> = {}): TimelineItem {
  const at = '2026-11-20T10:00:00';
  return {
    kind: 'activity',
    at,
    activity: {
      id,
      type: 'call',
      contact_id: 5,
      deal_id: 3,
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

function stageChange(id: number, extra: Partial<StageChange>): TimelineItem {
  const at = '2026-11-21T10:00:00';
  return {
    kind: 'stage_change',
    at,
    stage_change: {
      id,
      deal_id: 3,
      deal_name: 'Platform licence',
      from_stage: 'negotiation',
      to_stage: 'won',
      changed_at: at,
      ...extra,
    },
  };
}

/** Loads the timeline the way a record page does, so a change reloads it. */
function TimelineFromApi({ show }: { show: 'deal' | 'contact' }) {
  const query = useQuery({
    queryKey: ['timeline'],
    queryFn: () => api.get<TimelineItem[]>('/timeline'),
  });
  if (!query.data) return null;
  return <Timeline items={query.data} show={show} context={{ from: 'anywhere' }} />;
}

const reply = (status: number, body?: unknown) => () => ({ status, body });

function setup(
  timeline: TimelineItem[] | (() => { body: TimelineItem[] }),
  handlers: Record<string, unknown> = {},
  show: 'deal' | 'contact' = 'contact',
) {
  const calls = mockApi({
    'GET /api/timeline': timeline,
    'GET /api/contacts': [],
    'GET /api/deals': [],
    ...handlers,
  });
  renderWithProviders(<TimelineFromApi show={show} />);
  return calls;
}

const items = async () =>
  within(await screen.findByRole('list', { name: 'Timeline items' })).getAllByRole('listitem');

async function chooseFromMenu(label: string, item: 'Edit' | 'Delete') {
  await userEvent.click(screen.getByRole('button', { name: `Actions for ${label}` }));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

describe('Timeline actions', () => {
  it('marks a follow-up done and shows the saved value once the timeline reloads', async () => {
    let done = false;
    const calls = setup(() => ({ body: [activity(1, { follow_up_date: '2026-12-01', done })] }), {
      'PATCH /api/activities/1': (body: unknown) => {
        done = (body as { done: boolean }).done;
        return { body: activity(1, { follow_up_date: '2026-12-01', done }) };
      },
    });
    const box = await screen.findByRole('checkbox', { name: /Follow up 1 Dec 2026, mark done/ });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(box).toBeChecked();
    await waitFor(() => expect(calls.filter((c) => c.path === '/api/timeline')).toHaveLength(2));
    expect(screen.getByRole('checkbox', { name: /mark done/ })).toBeChecked();
    expect(calls).toContainEqual({
      method: 'PATCH',
      path: '/api/activities/1',
      body: { done: true },
    });
  });

  it('unticks a follow-up that was done', async () => {
    const calls = setup([activity(1, { follow_up_date: '2026-12-01', done: true })], {
      'PATCH /api/activities/1': activity(1, { follow_up_date: '2026-12-01' }),
    });
    const box = await screen.findByRole('checkbox', { name: /mark done/ });
    expect(box).toBeChecked();
    await userEvent.click(box);
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PATCH',
        path: '/api/activities/1',
        body: { done: false },
      }),
    );
  });

  it('says why marking a follow-up done failed', async () => {
    setup([activity(1, { follow_up_date: '2026-12-01' })], {
      'PATCH /api/activities/1': reply(404, { message: 'This activity was deleted' }),
    });
    await userEvent.click(await screen.findByRole('checkbox', { name: /mark done/ }));
    expect(await screen.findByText('This activity was deleted')).toBeInTheDocument();
  });

  it('deletes an activity from its menu', async () => {
    const calls = setup([activity(1)], { 'DELETE /api/activities/1': reply(204) });
    await items();
    await chooseFromMenu('Activity 1', 'Delete');
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/activities/1', body: undefined });
  });

  it('says why a delete failed', async () => {
    setup([activity(1)], {
      'DELETE /api/activities/1': reply(409, { message: 'Could not delete the activity' }),
    });
    await items();
    await chooseFromMenu('Activity 1', 'Delete');
    expect(await screen.findByText('Could not delete the activity')).toBeInTheDocument();
  });

  it('opens the activity in the edit form, and closes it', async () => {
    setup([activity(1, { description: 'Talked through pricing' })]);
    await items();
    await chooseFromMenu('Talked through pricing', 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the log form from the panel', async () => {
    setup([activity(1)]);
    await items();
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));
    expect(await screen.findByRole('dialog', { name: 'Log activity' })).toBeInTheDocument();
  });

  it('links items to their deal on a contact page, and leaves out a missing deal', async () => {
    setup(
      [stageChange(9, {}), activity(1), activity(2, { deal_id: null, deal_name: null })],
      {},
      'deal',
    );
    const [won, withDeal, withoutDeal] = await items();
    expect(won).toHaveTextContent('Moved from Negotiation to Won');
    expect(within(won).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/3',
    );
    expect(within(withDeal).getByRole('link', { name: 'Platform licence' })).toHaveAttribute(
      'href',
      '/deals/3',
    );
    expect(within(withoutDeal).queryByRole('link')).not.toBeInTheDocument();
  });

  it('links activities to their contact on a deal page, and leaves out a missing contact', async () => {
    setup([
      stageChange(9, { to_stage: 'lost' }),
      activity(1, { type: 'email' }),
      activity(2, { type: 'note', contact_id: null, contact_name: null }),
    ]);
    const [lost, withContact, withoutContact] = await items();
    expect(lost).toHaveTextContent('Moved from Negotiation to Lost');
    expect(within(lost).queryByRole('link')).not.toBeInTheDocument();
    expect(within(withContact).getByRole('link', { name: 'Ada Moss' })).toHaveAttribute(
      'href',
      '/contacts/5',
    );
    expect(within(withoutContact).queryByRole('link')).not.toBeInTheDocument();
  });
});
