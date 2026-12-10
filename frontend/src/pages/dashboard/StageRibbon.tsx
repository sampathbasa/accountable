import { Link } from 'react-router';

import type { Dashboard } from '../../api/types';
import { formatMoneyShort } from '../../lib/money';
import { STAGE_COLORS, STAGE_LABELS } from '../../lib/stages';
import styles from './Dashboard.module.css';

/** One solid block per open stage, as wide as its value, with a 120px minimum so labels fit. */
export function StageRibbon({ ribbon }: { ribbon: Dashboard['ribbon'] }) {
  const total = ribbon.reduce((sum, r) => sum + r.value_cents, 0) || 1;
  return (
    <ol className={styles.ribbon} aria-label="Open deals by stage">
      {ribbon.map((r) => {
        const c = STAGE_COLORS[r.stage];
        return (
          <li
            key={r.stage}
            style={{ flexGrow: r.value_cents / total, flexBasis: 0 }}
            className={styles.ribbonItem}
          >
            <Link
              to="/pipeline"
              className={styles.ribbonBlock}
              style={{ background: c.solid, color: c.solidText }}
            >
              <span className={styles.ribbonStage}>{STAGE_LABELS[r.stage]}</span>
              <span className={styles.ribbonValue}>{formatMoneyShort(r.value_cents)}</span>
            </Link>
            <span className={styles.ribbonSub}>
              {r.count} {r.count === 1 ? 'deal' : 'deals'}, {formatMoneyShort(r.expected_cents)}{' '}
              expected
            </span>
          </li>
        );
      })}
    </ol>
  );
}
