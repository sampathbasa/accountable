import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { contact, deal, mockApi, org, renderWithProviders } from '../test/utils';
import { DealForm } from './DealForm';

async function setup(handlers: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/organizations': [org(1, 'Acme'), org(2, 'Bolt')],
    'GET /api/contacts': [
      contact(1, 'Zed Acme', { organization_id: 1, organization_name: 'Acme' }),
      contact(2, 'Amy Bolt', { organization_id: 2, organization_name: 'Bolt' }),
      contact(3, 'Bea Bolt', { organization_id: 2, organization_name: 'Bolt' }),
    ],
    ...handlers,
  });
  const onOpenChange = vi.fn();
  renderWithProviders(<DealForm open onOpenChange={onOpenChange} />);
  await screen.findByRole('button', { name: 'Save' });
  return { calls, onOpenChange };
}

describe('DealForm', () => {
  it('fills in the usual probability for the stage, which can then be changed', async () => {
    await setup();
    const probability = screen.getByLabelText(/Probability/);
    expect(probability).toHaveValue('10');
    await userEvent.selectOptions(screen.getByLabelText(/Stage/), 'proposal');
    expect(probability).toHaveValue('50');
    await userEvent.clear(probability);
    await userEvent.type(probability, '35');
    expect(probability).toHaveValue('35');
  });

  it("lists the organization's contacts first", async () => {
    await setup();
    await screen.findByRole('option', { name: 'Bolt' });
    await userEvent.selectOptions(screen.getByLabelText(/Organization/), '2');
    const select = screen.getByLabelText('Main contact');
    const groups = within(select).getAllByRole('group');
    expect(groups[0]).toHaveAttribute('label', 'Bolt');
    expect(
      within(groups[0])
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Amy Bolt', 'Bea Bolt']);
    expect(groups[1]).toHaveAttribute('label', 'Other contacts');
    expect(
      within(groups[1])
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Zed Acme, Acme']);
  });

  it('requires a name, an organization and a value', async () => {
    const { calls } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name for the deal')).toBeInTheDocument();
    expect(screen.getByText('Choose the organization for this deal')).toBeInTheDocument();
    expect(screen.getByText("Enter the deal's value in US dollars")).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('sends dollars as cents', async () => {
    const { calls, onOpenChange } = await setup({
      'POST /api/deals': {
        status: 201,
        body: { ...deal(9, 'Platform licence'), offer_customer: null },
      },
    });
    await screen.findByRole('option', { name: 'Acme' });
    await userEvent.type(screen.getByLabelText(/^Name/), 'Platform licence');
    await userEvent.selectOptions(screen.getByLabelText(/Organization/), '1');
    await userEvent.type(screen.getByLabelText(/Value/), '12,500.50');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Platform licence',
      organization_id: 1,
      main_contact_id: null,
      stage: 'new',
      value_cents: 1_250_050,
      probability: 10,
      close_date: null,
    });
  });

  it('refuses a value over US$1,000,000,000', async () => {
    await setup();
    await userEvent.type(screen.getByLabelText(/Value/), '1000000000.01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Keep the value to US$1,000,000,000')).toBeInTheDocument();
  });
});
