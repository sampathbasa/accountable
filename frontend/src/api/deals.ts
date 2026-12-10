import { useQuery } from '@tanstack/react-query';

import type { Stage } from '../lib/stages';
import { api } from './client';
import { useChange } from './hooks';
import type { DealDetail, DealRow, DealSaved, DeleteCheck } from './types';

export interface DealInput {
  name: string;
  organization_id: number;
  main_contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
}

export const useDeals = () =>
  useQuery({ queryKey: ['deals'], queryFn: () => api.get<DealRow[]>('/deals') });

export const useDeal = (id: number) =>
  useQuery({ queryKey: ['deal', id], queryFn: () => api.get<DealDetail>(`/deals/${id}`) });

export const useAddDeal = () => useChange((body: DealInput) => api.post<DealSaved>('/deals', body));

export const useEditDeal = () =>
  useChange(({ id, ...body }: Partial<DealInput> & { id: number }) =>
    api.patch<DealSaved>(`/deals/${id}`, body),
  );

export const moveDeal = (dealId: number, stage: Stage, index: number) =>
  api.post<DealSaved>(`/deals/${dealId}/move`, { stage, index });

export const dealDeleteCheck = (id: number) => api.get<DeleteCheck>(`/deals/${id}/delete-check`);
export const deleteDeal = (id: number) => api.delete(`/deals/${id}`);
