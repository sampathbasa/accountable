import { MoreHorizontal } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';

import styles from './RowMenu.module.css';

interface Props {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * Edit and Delete for a row or a timeline item. Tables have hundreds of rows, so the Radix menu
 * is only mounted once it's first opened; until then the trigger is a plain button.
 */
export function RowMenu({ label, onEdit, onDelete }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  if (!mounted) {
    return (
      <button
        type="button"
        className={styles.trigger}
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        data-row-menu
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setMounted(true);
            setOpen(true);
          }
        }}
      >
        <MoreHorizontal size={18} />
      </button>
    );
  }

  return (
    <DropdownMenu.Root modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger
        className={styles.trigger}
        aria-label={`Actions for ${label}`}
        data-row-menu
      >
        <MoreHorizontal size={18} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={styles.content} align="end" sideOffset={4}>
          <DropdownMenu.Item className={styles.item} onSelect={onEdit}>
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Item className={`${styles.item} ${styles.danger}`} onSelect={onDelete}>
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
