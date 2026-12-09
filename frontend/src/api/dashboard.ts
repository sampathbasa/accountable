import { useQuery } from '@tanstack/react-query';

import { api } from './client';
import type { Dashboard } from './types';

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/dashboard') });
