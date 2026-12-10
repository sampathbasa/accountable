import { useQuery } from '@tanstack/react-query';

import { api } from './client';
import { useChange } from './hooks';
import type { DeleteCheck, Organization, OrganizationDetail, OrganizationRow } from './types';

export interface OrganizationInput {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export const useOrganizations = () =>
  useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.get<OrganizationRow[]>('/organizations'),
  });

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: ['organization', id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });

export const useIndustries = () =>
  useQuery({
    queryKey: ['industries'],
    queryFn: () => api.get<string[]>('/organizations/industries'),
  });

export const useAddOrganization = () =>
  useChange((body: OrganizationInput) => api.post<Organization>('/organizations', body));

export const useEditOrganization = () =>
  useChange(({ id, ...body }: Partial<OrganizationInput> & { id: number }) =>
    api.patch<Organization>(`/organizations/${id}`, body),
  );

export const organizationDeleteCheck = (id: number) =>
  api.get<DeleteCheck>(`/organizations/${id}/delete-check`);
export const deleteOrganization = (id: number) => api.delete(`/organizations/${id}`);
