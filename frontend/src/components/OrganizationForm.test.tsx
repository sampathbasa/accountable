import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { mockApi, org, renderWithProviders } from '../test/utils';
import { OrganizationForm } from './OrganizationForm';

function setup(handlers: Record<string, unknown> = {}) {
  const calls = mockApi({ 'GET /api/organizations/industries': ['Retail'], ...handlers });
  const onOpenChange = vi.fn();
  renderWithProviders(<OrganizationForm open onOpenChange={onOpenChange} />);
  return { calls, onOpenChange };
}

describe('OrganizationForm', () => {
  it('requires a name and says so by the label', async () => {
    const { calls } = setup();
    expect(screen.getByText('Required')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name for the organization')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('checks the limits', async () => {
    setup();
    await userEvent.type(screen.getByLabelText(/Name/), 'x'.repeat(201));
    await userEvent.click(screen.getByLabelText('Industry'));
    await userEvent.paste('i'.repeat(101));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Keep the name to 200 characters')).toBeInTheDocument();
    expect(screen.getByText('Keep the industry to 100 characters')).toBeInTheDocument();
  });

  it('sends trimmed text with blanks as null', async () => {
    const { calls, onOpenChange } = setup({
      'POST /api/organizations': { status: 201, body: org(1, 'Acme') },
    });
    await userEvent.type(screen.getByLabelText(/Name/), '  Acme  ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Acme',
      website: null,
      industry: null,
      notes: null,
    });
    expect(await screen.findByText('Organization added')).toBeInTheDocument();
  });

  it('shows server errors under their fields', async () => {
    setup({
      'POST /api/organizations': () => ({
        status: 422,
        body: { errors: { website: 'Keep the website to 200 characters' } },
      }),
    });
    await userEvent.type(screen.getByLabelText(/Name/), 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Keep the website to 200 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Website')).toHaveAttribute('aria-invalid', 'true');
  });
});
