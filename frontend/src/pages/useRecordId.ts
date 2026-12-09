import { useParams } from 'react-router';

import { ApiError } from '../api/client';

export function useRecordId(): number {
  const { id } = useParams();
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : -1;
}

export function isNotFound(error: unknown, id: number): boolean {
  return id < 0 || (error instanceof ApiError && (error.status === 404 || error.status === 422));
}
