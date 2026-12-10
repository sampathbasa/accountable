import { Link } from 'react-router';

import type { Dashboard } from '../../api/types';
import { formatMoney } from '../../lib/money';
import styles from './Dashboard.module.css';
import { StageRibbon } from './StageRibbon';

export function TopPanel({ data }: { data: Dashboard }) {
  const { open, won_month: won, follow_ups_due: due } = data;
  return (
    <section className={`${styles.panel} ${styles.top}`} aria-label="Summary">
      <div className={styles.figures}>
        <Link to="/pipeline" className={styles.figure} data-testid="open-pipeline">
          <span className={styles.figureLabel}>Open pipeline</span>
          <span className={`${styles.figureValue} ${styles.big}`}>
            {formatMoney(open.value_cents)}
          </span>
          <span className={styles.figureSub}>
            {open.count} open {open.count === 1 ? 'deal' : 'deals'}
          </span>
        </Link>
        <Link to="/pipeline" className={styles.figure} data-testid="expected-revenue">
          <span className={styles.figureLabel}>Expected revenue</span>
          <span className={styles.figureValue}>{formatMoney(open.expected_cents)}</span>
          <span className={styles.figureSub}>Value times probability of close</span>
        </Link>
        <span className={styles.spacer} />
        <Link to="/deals?stage=won" className={styles.figure} data-testid="won-this-month">
          <span className={styles.figureLabel}>Won this month</span>
          <span className={styles.figureValue}>{formatMoney(won.value_cents)}</span>
          <span className={styles.figureSub}>
            {won.count} {won.count === 1 ? 'deal' : 'deals'}
          </span>
        </Link>
        <a href="#follow-ups" className={styles.figure} data-testid="follow-ups-due">
          <span className={styles.figureLabel}>Follow-ups due</span>
          <span className={styles.figureValue}>
            <span className="late">{due.overdue}</span> / {due.upcoming}
          </span>
          <span className={styles.figureSub}>Overdue / next 7 days</span>
        </a>
      </div>
      <StageRibbon ribbon={data.ribbon} />
    </section>
  );
}
