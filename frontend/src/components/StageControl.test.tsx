import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../test/utils';
import { StageControl } from './StageControl';

function setup(disabled?: boolean) {
  const onChange = vi.fn();
  renderWithProviders(<StageControl stage="proposal" onChange={onChange} disabled={disabled} />);
  return { onChange, group: screen.getByRole('group', { name: 'Stage' }) };
}

describe('StageControl', () => {
  it('shows every stage in order, with the current one pressed', () => {
    const { group } = setup();
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([
      'New',
      'Qualified',
      'Proposal (current stage)',
      'Negotiation',
      'Won',
      'Lost',
    ]);
    expect(within(group).getByRole('button', { pressed: true })).toHaveTextContent('Proposal');
    expect(within(group).getAllByRole('button', { pressed: false })).toHaveLength(5);
  });

  it('changes to the stage clicked', async () => {
    const { group, onChange } = setup();
    await userEvent.click(within(group).getByRole('button', { name: 'Won' }));
    expect(onChange).toHaveBeenCalledWith('won');
  });

  it('does nothing when the current stage is clicked', async () => {
    const { group, onChange } = setup();
    await userEvent.click(within(group).getByRole('button', { pressed: true }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("can't be used while disabled", async () => {
    const { group, onChange } = setup(true);
    for (const button of within(group).getAllByRole('button')) expect(button).toBeDisabled();
    await userEvent.click(within(group).getByRole('button', { name: 'Lost' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
