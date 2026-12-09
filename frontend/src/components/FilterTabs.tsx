import styles from './FilterTabs.module.css';

export interface FilterTab {
  /** null for All. */
  value: string | null;
  label: string;
  count: number;
}

interface Props {
  label: string;
  tabs: FilterTab[];
  value: string | null;
  onChange: (value: string | null) => void;
}

export function FilterTabs({ label, tabs, value, onChange }: Props) {
  return (
    <div className={styles.tabs} role="group" aria-label={label}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value ?? 'all'}
            type="button"
            className={`${styles.tab} ${active ? styles.active : ''}`}
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
          >
            {tab.label}
            <span className={styles.count}>{tab.count}</span>
          </button>
        );
      })}
    </div>
  );
}
