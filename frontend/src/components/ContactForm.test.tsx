import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { contact, mockApi, org, renderWithProviders } from '../test/utils';
import { ContactForm } from './ContactForm';

async function setup(handlers: Record<string, unknown> = {}, organizationId?: number) {
  const calls = mockApi({
    'GET /api/organizations': [org(1, 'Acme'), org(2, 'Bolt')],
    ...handlers,
  });
  const onOpenChange = vi.fn();
  renderWithProviders(
    <ContactForm open onOpenChange={onOpenChange} organizationId={organizationId} />,
  );
  await screen.findByRole('button', { name: 'Save' });
  return { calls, onOpenChange };
}

describe('ContactForm', () => {
  it('requires a name', async () => {
    await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name for the contact')).toBeInTheDocument();
  });

  it('checks the email and phone', async () => {
    await setup();
    await userEvent.type(screen.getByLabelText(/Name/), 'Ada');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example');
    await userEvent.type(screen.getByLabelText('Phone'), '1'.repeat(51));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter an email address like name@company.com'),
    ).toBeInTheDocument();
    expect(screen.getByText('Keep the phone number to 50 characters')).toBeInTheDocument();
  });

  it('fills in the organization and sends the contact', async () => {
    const { calls, onOpenChange } = await setup(
      { 'POST /api/contacts': { status: 201, body: contact(5, 'Ada') } },
      2,
    );
    expect(await screen.findByRole('option', { name: 'Bolt' })).toBeInTheDocument();
    expect(screen.getByLabelText('Organization')).toHaveValue('2');
    await userEvent.type(screen.getByLabelText(/Name/), 'Ada Moss');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@bolt.example');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Ada Moss',
      email: 'ada@bolt.example',
      phone: null,
      job_title: null,
      organization_id: 2,
      status: 'lead',
    });
  });

  it('shows server errors under their fields', async () => {
    await setup({
      'POST /api/contacts': () => ({
        status: 422,
        body: { errors: { organization_id: 'Choose an organization from the list' } },
      }),
    });
    await userEvent.type(screen.getByLabelText(/Name/), 'Ada');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose an organization from the list')).toBeInTheDocument();
  });
});
