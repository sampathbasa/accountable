import { ArrowRight, Check, FileText, Mail, Phone, X } from 'lucide-react';
import { Link } from 'react-router';

import type { Dashboard, TimelineItem } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { stageChangeText } from '../../components/Timeline';
import { formatWhen } from '../../lib/dates';
import styles from './Dashboard.module.css';

const ACTIVITY_ICONS = { note: FileText, call: Phone, email: Mail };

function Icon({ item }: { item: TimelineItem }) {
  if (item.kind === 'activity') {
    const I = ACTIVITY_ICONS[item.activity.type];
    return (
      <span className={styles.recentIcon}>
        <I size={16} />
      </span>
    );
  }
  const to = item.stage_change.to_stage;
  if (to === 'won')
    return (
      <span className={styles.recentIcon} style={{ background: '#06D6A0' }}>
        <Check size={16} />
      </span>
    );
  if (to === 'lost')
    return (
      <span className={styles.recentIcon} style={{ background: 'rgba(157, 176, 182, 0.35)' }}>
        <X size={16} />
      </span>
    );
  return (
    <span className={styles.recentIcon} style={{ background: 'rgba(255, 193, 69, 0.3)' }}>
      <ArrowRight size={16} />
    </span>
  );
}

export function RecentActivity({ recent }: { recent: Dashboard['recent'] }) {
  return (
    <section className={`${styles.panel} ${styles.listPanel}`} aria-label="Recent activity">
      <div className={styles.panelHead}>
        <h2>Recent activity</h2>
      </div>
      {recent.length === 0 ? (
        <EmptyState title="Nothing has happened yet" />
      ) : (
        <ul className={styles.list}>
          {recent.map((item) => (
            <li
              key={item.kind === 'activity' ? `a${item.activity.id}` : `s${item.stage_change.id}`}
              className={styles.recent}
            >
              <Icon item={item} />
              <div className={styles.itemBody}>
                {item.kind === 'activity' ? (
                  <>
                    <p className={styles.itemText}>{item.activity.description}</p>
                    <p className={styles.itemMeta}>
                      {[
                        item.activity.deal_id !== null && (
                          <Link key="d" to={`/deals/${item.activity.deal_id}`}>
                            {item.activity.deal_name}
                          </Link>
                        ),
                        item.activity.contact_id !== null && (
                          <Link key="c" to={`/contacts/${item.activity.contact_id}`}>
                            {item.activity.contact_name}
                          </Link>
                        ),
                      ]
                        .filter(Boolean)
                        .flatMap((link, i) => (i === 0 ? [link] : [', ', link]))}
                    </p>
                  </>
                ) : (
                  <>
                    <p className={styles.itemText}>
                      {stageChangeText(item.stage_change.from_stage, item.stage_change.to_stage)}
                    </p>
                    <p className={styles.itemMeta}>
                      <Link to={`/deals/${item.stage_change.deal_id}`}>
                        {item.stage_change.deal_name}
                      </Link>
                    </p>
                  </>
                )}
                <p className={styles.itemMeta}>{formatWhen(item.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
