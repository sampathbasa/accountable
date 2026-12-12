import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mockApi, storeSession } from '../test/utils';
import { SignedIn } from './SignedIn';

const CONFIG = {
  supabase_url: 'http://auth.test',
  supabase_publishable_key: 'publishable-key',
  team_timezone: 'Europe/London',
};

function renderAt(route: string) {
  render(
    <MemoryRouter initialEntries={[route]}>
      <SignedIn>
        <Routes>
          <Route path="/deals/:id" element={<h1>Deal page</h1>} />
          <Route path="*" element={<h1>Somewhere else</h1>} />
        </Routes>
      </SignedIn>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('SignedIn', () => {
  it('shows the app when signed in', () => {
    storeSession('test@example.com');
    renderAt('/deals/12');
    expect(screen.getByRole('heading', { name: 'Deal page' })).toBeInTheDocument();
  });

  it('shows the sign-in screen at any address, then the page asked for', async () => {
    mockApi({
      'GET /api/config': CONFIG,
      'POST http://auth.test/auth/v1/token?grant_type=password': {
        access_token: 'access',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'refresh',
        user: { id: 'u1', email: 'test@example.com' },
      },
    });
    storeSession(null);
    renderAt('/deals/12');

    expect(screen.queryByRole('heading', { name: 'Deal page' })).not.toBeInTheDocument();
    const user = userEvent.setup({ delay: null });
    await user.type(screen.getByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'test-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Deal page' })).toBeInTheDocument();
  });

  it('goes back to the sign-in screen when the session ends', () => {
    storeSession('test@example.com');
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Somewhere else' })).toBeInTheDocument();

    storeSession(null);

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });
});
