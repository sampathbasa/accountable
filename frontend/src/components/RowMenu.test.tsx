import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RowMenu } from './RowMenu';

describe('RowMenu', () => {
  it('opens from the keyboard and gives focus back to its button on Escape', async () => {
    const user = userEvent.setup();
    render(<RowMenu label="Alpha" onEdit={vi.fn()} onDelete={vi.fn()} />);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for Alpha' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(await screen.findByRole('menu')).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Alpha' })).toHaveFocus();
  });

  it('runs Edit when it is chosen', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(<RowMenu label="Alpha" onEdit={onEdit} onDelete={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Actions for Alpha' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledOnce();
  });
});
