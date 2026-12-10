import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { DeleteCheck } from '../api/types';
import { renderWithProviders } from '../test/utils';
import { ConfirmDelete, describeDelete, type RecordKind } from './ConfirmDelete';

function open(kind: RecordKind, check: DeleteCheck, remove = vi.fn(async () => {})) {
  const onOpenChange = vi.fn();
  renderWithProviders(
    <ConfirmDelete
      kind={kind}
      id={7}
      name="Halvorsen Freight"
      open
      onOpenChange={onOpenChange}
      check={async () => check}
      remove={remove}
    />,
  );
  return { remove, onOpenChange };
}

const counts = (
  deletes: Partial<Record<'contacts' | 'deals' | 'activities' | 'stage_changes', number>>,
  keeps = 0,
): DeleteCheck => ({
  blocked: false,
  deletes: { contacts: 0, deals: 0, activities: 0, stage_changes: 0, ...deletes },
  keeps: { activities: keeps },
});

describe('describeDelete', () => {
  it('says what goes with an organization, and what stays', () => {
    expect(
      describeDelete(
        'organization',
        counts({ contacts: 3, deals: 2, activities: 14, stage_changes: 9 }, 1) as never,
      ),
    ).toBe(
      "This also deletes 3 contacts, 2 deals and 14 activities. 1 activity stays, because it's also linked to another organization's contact or deal.",
    );
  });

  it('uses the singular and handles nothing else', () => {
    expect(describeDelete('organization', counts({ contacts: 1 }) as never)).toBe(
      'This also deletes 1 contact.',
    );
    expect(describeDelete('contact', counts({}) as never)).toBe('Nothing else is deleted.');
    expect(describeDelete('contact', counts({ activities: 2 }, 2) as never)).toBe(
      'This also deletes 2 activities. 2 activities stay on their deals.',
    );
    expect(describeDelete('deal', counts({ activities: 1, stage_changes: 3 }, 1) as never)).toBe(
      'This also deletes 1 activity and its stage history. 1 activity stays on its contact.',
    );
  });
});

describe('ConfirmDelete', () => {
  it('shows the counts and deletes on confirm', async () => {
    const { remove, onOpenChange } = open(
      'organization',
      counts({ contacts: 3, deals: 2, activities: 14 }, 1),
    );
    expect(
      screen.getByRole('alertdialog', { name: 'Delete Halvorsen Freight?' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        /This also deletes 3 contacts, 2 deals and 14 activities\. 1 activity stays/,
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete organization' }));
    expect(remove).toHaveBeenCalledWith(7);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument();
  });

  it('lists the blocking deals as links and offers only Close', async () => {
    open('organization', {
      blocked: true,
      message:
        "Halvorsen Freight can't be deleted while one of its contacts is the main contact on another organization's deal.",
      blocking: [
        {
          deal_id: 4,
          deal_name: 'Fleet analytics',
          deal_organization_name: 'Larkspur Academy',
          contact_id: 9,
          contact_name: 'Ada Moss',
        },
      ],
    });
    expect(await screen.findByRole('link', { name: 'Fleet analytics' })).toHaveAttribute(
      'href',
      '/deals/4',
    );
    expect(screen.getByText(/main contact Ada Moss/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('deletes nothing on Cancel', async () => {
    const { remove, onOpenChange } = open('deal', counts({ stage_changes: 1 }));
    await screen.findByText(/its stage history/);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(remove).not.toHaveBeenCalled();
  });
});
