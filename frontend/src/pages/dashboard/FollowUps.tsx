import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Link } from 'react-router';

import { useEditActivity } from '../../api/activities';
import type { Activity, Dashboard } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toaster';
import styles from './Dashboard.module.css';

type Chip = 'overdue' | 'week';

export function FollowUps({ data }: { data: Dashboard }) {
  const [chip, setChip] = useState<Chip | null>(null);
  const edit = useEditActivity();
  const toast = useToast();
  const { overdue, upcoming } = data.follow_ups_due;
  const items = data.follow_ups.filter((a) =>
    chip === 'overdue' ? a.overdue : chip === 'week' ? !a.overdue : true,
  );

  function markDone(activity: Activity) {
    edit.mutate(
      { id: activity.id, done: true },
      {
        onSuccess: () => toast({ message: 'Follow-up done' }),
        onError: (error) => toast({ message: error.message, tone: 'error' }),
      },
    );
  }

  const toggle = (value: Chip) => setChip((current) => (current === value ? null : value));

  return (
    <section
      className={`${styles.panel} ${styles.listPanel}`}
      id="follow-ups"
      aria-label="Follow-ups"
    >
      <div className={styles.panelHead}>
        <h2>Follow-ups</h2>
        <div className={styles.chips}>
          <button
            type="button"
            className={`${styles.chip} ${styles.chipOverdue}`}
            aria-pressed={chip === 'overdue'}
            onClick={() => toggle('overdue')}
          >
            {overdue} overdue
          </button>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={chip === 'week'}
            onClick={() => toggle('week')}
          >
            {upcoming} this week
          </button>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No follow-ups due" />
      ) : (
        <ul className={styles.list}>
          {items.map((a) => {
            const date = parseISO(a.follow_up_date!);
            return (
              <li key={a.id} className={styles.followUp} data-testid="follow-up">
                <span
                  className={`${styles.dateTile} ${a.overdue ? styles.dateTileLate : ''}`}
                  aria-label={format(date, 'd MMM yyyy')}
                >
                  <span className={styles.tileDay}>{format(date, 'd')}</span>
                  <span className={styles.tileMonth}>{format(date, 'MMM')}</span>
                </span>
                <div className={styles.itemBody}>
                  <p className={styles.itemText}>{a.description}</p>
                  <p className={styles.itemMeta}>
                    {[
                      a.deal_id !== null && (
                        <Link key="d" to={`/deals/${a.deal_id}`}>
                          {a.deal_name}
                        </Link>
                      ),
                      a.contact_id !== null && (
                        <Link key="c" to={`/contacts/${a.contact_id}`}>
                          {a.contact_name}
                        </Link>
                      ),
                    ]
                      .filter(Boolean)
                      .flatMap((link, i) => (i === 0 ? [link] : [', ', link]))}
                  </p>
                </div>
                <input
                  type="checkbox"
                  className={styles.check}
                  aria-label={`Mark "${a.description}" done`}
                  onChange={() => markDone(a)}
                  disabled={edit.isPending}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
