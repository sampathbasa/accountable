import { QueryClient } from '@tanstack/react-query';

import { onSessionEnd } from '../auth/session';
import { ApiError } from './client';

export function makeQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        // Also fires when the tab becomes visible again, so a change by someone else shows (R14.12).
        refetchOnWindowFocus: true,
        // Covers the backend starting a moment after the browser opens. A 4xx won't change on retry.
        retry: (failures, error) =>
          failures < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        retryDelay: 500,
      },
      mutations: { retry: false },
    },
  });
  // Nothing one person loaded may show for the next (R14.5).
  onSessionEnd(() => client.clear());
  return client;
}

/**
 * After any change. The plan asks for the touched resource plus `dashboard` and `pipeline`;
 * records show up on each other's pages (a deal on its organization and contact), so every
 * query is marked stale. Only the ones on screen refetch.
 */
export function invalidateAfterChange(client: QueryClient): Promise<void> {
  return client.invalidateQueries();
}
