import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { signOut, useSession } from '../auth/session';
import { applyMode, MODE_KEY } from '../lib/mode';
import { UserMenu } from './UserMenu';

vi.mock('../auth/session', () => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

function renderMenu(email: string | null = 'sam.lee@acme.com') {
  vi.mocked(useSession).mockReturnValue(email ? { email } : null);
  const user = userEvent.setup();
  render(<UserMenu />);
  return user;
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Your menu' }));
  return screen.findByRole('menu');
}

afterEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  applyMode('light');
});

describe('UserMenu', () => {
  it('shows the initials on the button', () => {
    renderMenu();
    expect(screen.getByRole('button', { name: 'Your menu' })).toHaveTextContent('SL');
  });

  it('shows nothing when nobody is signed in', () => {
    renderMenu(null);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the email, the theme choice and Sign out', async () => {
    const menu = await openMenu(renderMenu());
    expect(menu).toHaveTextContent('sam.lee@acme.com');
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).not.toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'System' })).not.toBeChecked();
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('applies and saves a theme choice and keeps the menu open', async () => {
    const user = renderMenu();
    await openMenu(user);
    await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).toBeChecked();
  });

  it('starts with the saved choice checked', async () => {
    localStorage.setItem(MODE_KEY, 'system');
    await openMenu(renderMenu());
    expect(screen.getByRole('menuitemradio', { name: 'System' })).toBeChecked();
  });

  it('signs out', async () => {
    const user = renderMenu();
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('opens from the keyboard and closes on Escape, giving focus back', async () => {
    const user = renderMenu();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Your menu' })).toHaveFocus();
  });
});
