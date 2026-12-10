import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DealSaved } from '../api/types';
import { contact, deal, mockApi, renderWithProviders } from '../test/utils';
import { useCustomerOffer } from './useCustomerOffer';

const lead = contact(5, 'Dana Lee');
const wonDeal = (offer: DealSaved['offer_customer']): DealSaved => ({
  ...deal(9, 'Platform licence', { stage: 'won', main_contact_id: 5 }),
  offer_customer: offer,
});

/** A button that hands the deal to the offer, as a save or a move does. */
function Harness({ saved }: { saved: DealSaved }) {
  const offer = useCustomerOffer();
  return (
    <button type="button" onClick={() => offer(saved)}>
      Saved
    </button>
  );
}

async function save(saved: DealSaved) {
  renderWithProviders(<Harness saved={saved} />);
  await userEvent.click(screen.getByRole('button', { name: 'Saved' }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useCustomerOffer', () => {
  it('offers nothing when the deal has no contact to make a customer', async () => {
    const calls = mockApi({});
    await save(wonDeal(null));
    expect(screen.queryByText(/is won/)).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('makes the contact a customer when the offer is taken', async () => {
    const calls = mockApi({
      'PATCH /api/contacts/5': { ...lead, status: 'customer' },
    });
    await save(wonDeal(lead));
    expect(
      await screen.findByText('Platform licence is won. Make Dana Lee a customer?'),
    ).toBeInTheDocument();
    expect(calls).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Make Dana Lee a customer' }));
    expect(await screen.findByText('Dana Lee is now a customer')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'PATCH')).toEqual([
      { method: 'PATCH', path: '/api/contacts/5', body: { status: 'customer' } },
    ]);
  });

  it('says why when the contact could not be changed', async () => {
    mockApi({
      'PATCH /api/contacts/5': () => ({
        status: 409,
        body: { message: 'That contact was deleted' },
      }),
    });
    await save(wonDeal(lead));
    await userEvent.click(await screen.findByRole('button', { name: 'Make Dana Lee a customer' }));
    expect(await screen.findByText('That contact was deleted')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('Dana Lee is now a customer')).not.toBeInTheDocument(),
    );
  });
});
