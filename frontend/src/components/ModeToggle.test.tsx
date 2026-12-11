import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { applyMode } from '../lib/mode';
import { ModeToggle } from './ModeToggle';

afterEach(() => {
  localStorage.clear();
  applyMode('light');
});

const html = () => document.documentElement;

describe('ModeToggle', () => {
  it('offers dark mode with a moon in light mode', () => {
    const { container } = render(<ModeToggle />);
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
    expect(container.querySelector('.lucide-moon')).toBeInTheDocument();
  });

  it('switches to dark mode and back, and stores each choice', async () => {
    const user = userEvent.setup();
    const { container } = render(<ModeToggle />);

    await user.click(screen.getByRole('button', { name: 'Dark mode' }));
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument();
    expect(container.querySelector('.lucide-sun')).toBeInTheDocument();
    expect(html()).toHaveAttribute('data-mode', 'dark');
    expect(localStorage.getItem('accountable-mode')).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Light mode' }));
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
    expect(html()).not.toHaveAttribute('data-mode');
    expect(localStorage.getItem('accountable-mode')).toBe('light');
  });

  it('can be pressed with Enter and with Space', async () => {
    const user = userEvent.setup();
    render(<ModeToggle />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(html()).toHaveAttribute('data-mode', 'dark');
    await user.keyboard(' ');
    expect(html()).not.toHaveAttribute('data-mode');
  });

  it('starts in the mode already on the page', () => {
    applyMode('dark');
    render(<ModeToggle />);
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument();
  });
});
