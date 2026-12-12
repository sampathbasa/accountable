import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mockApi, renderWithProviders } from '../test/utils';
import { CREDENTIALS_MESSAGE, SignIn, UNREACHABLE_MESSAGE } from './SignIn';

const CONFIG = {
  supabase_url: 'http://auth.test',
  supabase_publishable_key: 'publishable-key',
  team_timezone: 'Europe/London',
};
const PASSWORD_GRANT = 'POST http://auth.test/auth/v1/token?grant_type=password';

type Answer = { status?: number; body?: unknown } | Promise<{ status?: number; body?: unknown }>;

function renderSignIn(answer: () => Answer) {
  const calls = mockApi({ 'GET /api/config': CONFIG, [PASSWORD_GRANT]: answer });
  renderWithProviders(<SignIn />, { email: null });
  return calls;
}

async function fillIn(email: string, password: string) {
  const user = userEvent.setup({ delay: null });
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SignIn', () => {
  it('shows the brand, the fields and the note, with no other way in', () => {
    renderSignIn(() => ({ status: 400 }));
    expect(screen.getByText('Accountable')).toBeInTheDocument();
    expect(screen.getByText('Every customer, every deal.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(
      screen.getByText('No account? Ask whoever runs Accountable to add you.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('asks for a blank email and password without calling Supabase', async () => {
    const calls = renderSignIn(() => ({ status: 400 }));
    await fillIn('', '');
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toEqual([]);
  });

  it('says when the email and password do not match', async () => {
    renderSignIn(() => ({ status: 400, body: { error: 'invalid_grant' } }));
    await fillIn('test@example.com', 'wrong');
    expect(await screen.findByText(CREDENTIALS_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('says when the sign-in service cannot be reached', async () => {
    renderSignIn(() => {
      throw new TypeError('Failed to fetch');
    });
    await fillIn('test@example.com', 'test-password');
    expect(await screen.findByText(UNREACHABLE_MESSAGE)).toBeInTheDocument();
  });

  it('says "Signing in" and cannot be pressed again while it waits', async () => {
    let answer: (reply: { status: number }) => void = () => {};
    const calls = renderSignIn(() => new Promise((resolve) => (answer = resolve)));
    await fillIn(' test@example.com ', 'test-password');

    const button = await screen.findByRole('button', { name: 'Signing in' });
    expect(button).toBeDisabled();
    expect(calls.at(-1)?.body).toEqual({ email: 'test@example.com', password: 'test-password' });

    answer({ status: 400 });
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
});
