import type { ReactNode } from 'react';

import styles from './Details.module.css';

/** Label and value pairs for the left column of a record page. */
export function Details({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className={styles.list}>
      {items.map((item) => (
        <div key={item.label} className={styles.item}>
          <dt>{item.label}</dt>
          <dd>
            {item.value === null || item.value === undefined || item.value === '' ? (
              <span className="secondary">Not set</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RecordLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className={styles.layout}>
      <div className={styles.left}>{left}</div>
      <div className={styles.right}>{right}</div>
    </div>
  );
}
