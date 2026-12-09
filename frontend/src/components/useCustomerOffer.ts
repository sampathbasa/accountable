import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { editContact } from '../api/contacts';
import { invalidateAfterChange } from '../api/queryClient';
import type { DealSaved } from '../api/types';
import { useToast } from './Toaster';

/** After a save or move that wins a deal: offer to make its main contact a customer (plan 2.5.7). */
export function useCustomerOffer() {
  const toast = useToast();
  const client = useQueryClient();
  return useCallback(
    (deal: DealSaved) => {
      const contact = deal.offer_customer;
      if (!contact) return;
      toast({
        message: `${deal.name} is won. Make ${contact.name} a customer?`,
        duration: 10_000,
        action: {
          label: `Make ${contact.name} a customer`,
          onClick: () => {
            editContact({ id: contact.id, status: 'customer' })
              .then(() => invalidateAfterChange(client))
              .then(() => toast({ message: `${contact.name} is now a customer` }))
              .catch((error: Error) => toast({ message: error.message, tone: 'error' }));
          },
        },
      });
    },
    [client, toast],
  );
}
