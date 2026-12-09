import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './client';

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        refetchOnWindowFocus: true,
        // Covers the backend starting a moment after the browser opens. A 4xx won't change on retry.
        retry: (failures, error) =>
          failures < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        retryDelay: 500,
      },
      mutations: { retry: false },
    },
  });
}

/**
 * After any change. The plan asks for the touched resource plus `dashboard` and `pipeline`;
 * records show up on each other's pages (a deal on its organization and contact), so every
 * query is marked stale. Only the ones on screen refetch.
 */
export function invalidateAfterChange(client: QueryClient): Promise<void> {
  return client.invalidateQueries();
}
