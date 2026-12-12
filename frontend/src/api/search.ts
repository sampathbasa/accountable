import { useQuery } from '@tanstack/react-query';

import type { Stage } from '../lib/stages';
import { api } from './client';

export const MIN_SEARCH_LENGTH = 2;

export interface SearchGroup<T> {
  total: number;
  items: T[];
}

export interface SearchResults {
  organizations: SearchGroup<{ id: number; name: string; industry: string | null }>;
  contacts: SearchGroup<{ id: number; name: string; organization_name: string | null }>;
  deals: SearchGroup<{
    id: number;
    name: string;
    organization_name: string | null;
    stage: Stage | null;
  }>;
}

/**
 * Keyed on the text, so a reply for older text is never shown for newer text.
 * Text shorter than the minimum, after trimming, asks nothing.
 */
export const useSearch = (text: string) => {
  const trimmed = text.trim();
  return useQuery({
    queryKey: ['search', trimmed],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(trimmed)}`),
    enabled: trimmed.length >= MIN_SEARCH_LENGTH,
  });
};
