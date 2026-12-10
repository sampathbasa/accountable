import { api } from './client';
import { useChange } from './hooks';
import type { Activity, ActivityType } from './types';

export interface ActivityInput {
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
}

export const useAddActivity = () =>
  useChange((body: ActivityInput) => api.post<Activity>('/activities', body));

export const useEditActivity = () =>
  useChange(({ id, ...body }: Partial<ActivityInput> & { id: number }) =>
    api.patch<Activity>(`/activities/${id}`, body),
  );

export const useDeleteActivity = () => useChange((id: number) => api.delete(`/activities/${id}`));
