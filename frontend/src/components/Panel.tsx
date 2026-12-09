import type { ReactNode } from 'react';

import styles from './Panel.module.css';

interface Props {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  label?: string;
}

export function Panel({ title, aside, children, className, id, label }: Props) {
  return (
    <section className={`${styles.panel} ${className ?? ''}`} id={id} aria-label={label}>
      {(title || aside) && (
        <div className={styles.head}>
          {title && <h2>{title}</h2>}
          {aside && <div className={styles.aside}>{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
