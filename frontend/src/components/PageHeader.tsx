import type { ReactNode } from 'react';

import styles from './PageHeader.module.css';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Beside the title, such as a status badge. */
  badge?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({ title, subtitle, badge, children }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <div className={styles.titleRow}>
          <h1>{title}</h1>
          {badge}
        </div>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}
