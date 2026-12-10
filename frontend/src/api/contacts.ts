import { useQuery } from '@tanstack/react-query';

import { api } from './client';
import { useChange } from './hooks';
import type { ContactDetail, ContactRow, ContactStatus, DeleteCheck } from './types';

export interface ContactInput {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export const useContacts = () =>
  useQuery({ queryKey: ['contacts'], queryFn: () => api.get<ContactRow[]>('/contacts') });

export const useContact = (id: number) =>
  useQuery({ queryKey: ['contact', id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });

export const useAddContact = () =>
  useChange((body: ContactInput) => api.post<ContactRow>('/contacts', body));

export const editContact = ({ id, ...body }: Partial<ContactInput> & { id: number }) =>
  api.patch<ContactRow>(`/contacts/${id}`, body);

export const useEditContact = () => useChange(editContact);

export const contactDeleteCheck = (id: number) =>
  api.get<DeleteCheck>(`/contacts/${id}/delete-check`);
export const deleteContact = (id: number) => api.delete(`/contacts/${id}`);
