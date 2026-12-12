import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockApi, storeSession } from '../test/utils';
import { NETWORK_MESSAGE } from './client';
import { useDashboard } from './dashboard';
import { invalidateAfterChange, makeQueryClient } from './queryClient';
import type { Dashboard } from './types';

const DASHBOARD = { today: '2026-12-09' } as Dashboard;

function renderDashboard() {
  const client = makeQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useDashboard(), { wrapper });
  return { result, client };
}

/** Retries wait 500 ms each. A fake clock skips the waits, so each test stays well under a second. */
async function skipRetryWaits() {
  for (let retry = 0; retry < 3; retry++) await act(() => vi.advanceTimersByTimeAsync(500));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('makeQueryClient', () => {
  it('fetches the dashboard', async () => {
    const calls = mockApi({ 'GET /api/dashboard': DASHBOARD });
    const { result } = renderDashboard();
    await waitFor(() => expect(result.current.data).toEqual(DASHBOARD));
    expect(calls).toEqual([{ method: 'GET', path: '/api/dashboard', body: undefined }]);
  });

  it('tries again when the backend is not up yet', async () => {
    let attempts = 0;
    mockApi({
      'GET /api/dashboard': () => (++attempts === 1 ? { status: 502 } : { body: DASHBOARD }),
    });
    const { result } = renderDashboard();
    await skipRetryWaits();
    await waitFor(() => expect(result.current.data).toEqual(DASHBOARD));
    expect(attempts).toBe(2);
  });

  it('gives up on a server error after three retries', async () => {
    const calls = mockApi({
      'GET /api/dashboard': () => ({ status: 500, body: { message: 'Database is locked' } }),
    });
    const { result } = renderDashboard();
    await skipRetryWaits();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Database is locked');
    expect(calls).toHaveLength(4);
  });

  it('does not retry a request the backend rejected', async () => {
    const calls = mockApi({
      'GET /api/dashboard': () => ({ status: 422, body: { message: 'Bad request' } }),
    });
    const { result } = renderDashboard();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Bad request');
    expect(calls).toHaveLength(1);
  });

  it('reports an unreachable backend after the retries', async () => {
    const calls = mockApi({ 'GET /api/dashboard': () => ({ status: 504 }) });
    const { result } = renderDashboard();
    await skipRetryWaits();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(NETWORK_MESSAGE);
    expect(calls).toHaveLength(4);
  });
});

describe('invalidateAfterChange', () => {
  it('refetches what is on screen', async () => {
    const calls = mockApi({ 'GET /api/dashboard': DASHBOARD });
    const { result, client } = renderDashboard();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    await invalidateAfterChange(client);

    expect(calls).toHaveLength(2);
  });
});

describe('sharing and signing out', () => {
  it('reloads when the tab is shown again, so changes by others show', async () => {
    const calls = mockApi({ 'GET /api/dashboard': DASHBOARD });
    const { result } = renderDashboard();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(calls).toHaveLength(2));
  });

  it("clears what was loaded when the session ends, so the next person can't see it", async () => {
    mockApi({ 'GET /api/dashboard': DASHBOARD });
    const { result, client } = renderDashboard();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    storeSession(null);

    expect(client.getQueryCache().getAll()).toEqual([]);
  });
});
