import { useMutation, useQueryClient, type UseMutationOptions } from '@tanstack/react-query';

import { ApiError } from './client';
import { invalidateAfterChange } from './queryClient';

/** A mutation that marks every screen stale once it succeeds. */
export function useChange<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  options: Omit<UseMutationOptions<TData, ApiError, TVars>, 'mutationFn'> = {},
) {
  const client = useQueryClient();
  return useMutation<TData, ApiError, TVars>({
    ...options,
    mutationFn,
    onSuccess: async (...args) => {
      await invalidateAfterChange(client);
      await options.onSuccess?.(...args);
    },
  });
}
