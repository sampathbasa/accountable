import { X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import type { ReactNode } from 'react';

import styles from './Dialog.module.css';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Every dialog has a description; Radix warns in the console without one. */
  description: string;
  children: ReactNode;
}

export function Dialog({ open, onOpenChange, title, description, children }: Props) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={styles.overlay} />
        <D.Content className={styles.content}>
          <div className={styles.head}>
            <D.Title className={styles.title}>{title}</D.Title>
            <D.Close className={styles.close} aria-label="Close">
              <X size={18} />
            </D.Close>
          </div>
          <D.Description className={styles.description}>{description}</D.Description>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
