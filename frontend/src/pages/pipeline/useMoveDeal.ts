import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import type { ApiError } from '../../api/client';
import { moveDeal } from '../../api/deals';
import { PIPELINE_KEY } from '../../api/pipeline';
import { invalidateAfterChange } from '../../api/queryClient';
import type { DealSaved, Pipeline } from '../../api/types';
import { useToast } from '../../components/Toaster';
import { useCustomerOffer } from '../../components/useCustomerOffer';
import { applyMove } from '../../lib/board';
import { todayISO } from '../../lib/dates';
import type { Stage } from '../../lib/stages';

interface MoveVars {
  dealId: number;
  dealName: string;
  stage: Stage;
  index: number;
  /** The error count when the move was queued. A move from before a refusal is dropped. */
  generation: number;
}

/**
 * Moves a deal on the board (plan 2.5.6): the board and its totals change at once, moves go
 * to the server one at a time in order, and a refused move reloads the board from the server.
 */
export function useMoveDeal() {
  const client = useQueryClient();
  const toast = useToast();
  const offer = useCustomerOffer();
  const errors = useRef(0);
  const pending = useRef(0);

  const mutation = useMutation<DealSaved | null, ApiError, MoveVars>({
    mutationKey: ['pipeline-move'],
    scope: { id: 'pipeline-move' },
    mutationFn: async (vars) => {
      // Worked out from a board the server refused: drop it. The reload puts the card back.
      if (vars.generation !== errors.current) return null;
      return moveDeal(vars.dealId, vars.stage, vars.index);
    },
    onSuccess: (deal) => {
      if (deal) offer(deal);
    },
    onError: (error, vars) => {
      errors.current += 1;
      toast({ message: `Couldn't move ${vars.dealName}: ${error.message}`, tone: 'error' });
      void client.invalidateQueries({ queryKey: PIPELINE_KEY });
    },
    onSettled: () => {
      pending.current -= 1;
      if (pending.current === 0) void invalidateAfterChange(client);
    },
  });

  const { mutate } = mutation;

  return useCallback(
    (dealId: number, dealName: string, stage: Stage, index: number) => {
      void client.cancelQueries({ queryKey: PIPELINE_KEY });
      client.setQueryData<Pipeline>(PIPELINE_KEY, (board) =>
        board ? applyMove(board, dealId, stage, index, todayISO()) : board,
      );
      pending.current += 1;
      mutate({ dealId, dealName, stage, index, generation: errors.current });
    },
    [client, mutate],
  );
}
