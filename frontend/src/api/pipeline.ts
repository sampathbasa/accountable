import { useQuery } from '@tanstack/react-query';

import { api } from './client';
import type { Pipeline } from './types';

export const PIPELINE_KEY = ['pipeline'] as const;

export const usePipeline = () =>
  useQuery({ queryKey: PIPELINE_KEY, queryFn: () => api.get<Pipeline>('/pipeline') });
