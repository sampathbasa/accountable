import { ArrowRight, Check, Mail, Phone, Plus, StickyNote, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useDeleteActivity, useEditActivity } from '../api/activities';
import type { Activity, TimelineItem } from '../api/types';
import { formatDate, formatWhen } from '../lib/dates';
import { STAGE_LABELS } from '../lib/stages';
import { ActivityForm, type ActivityContext } from './ActivityForm';
import { AddedBy } from './AddedBy';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Panel } from './Panel';
import { RowMenu } from './RowMenu';
import styles from './Timeline.module.css';
import { useToast } from './Toaster';

const ICONS = { note: StickyNote, call: Phone, email: Mail };

export function stageChangeText(from: string | null, to: string): string {
  const toLabel = STAGE_LABELS[to as keyof typeof STAGE_LABELS];
  return from === null
    ? `Added at ${toLabel}`
    : `Moved from ${STAGE_LABELS[from as keyof typeof STAGE_LABELS]} to ${toLabel}`;
}

interface Props {
  items: TimelineItem[];
  context: ActivityContext;
  /** Show which deal or contact each item is for (on a contact's page, the deal). */
  show: 'deal' | 'contact';
}

export function Timeline({ items, context, show }: Props) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const edit = useEditActivity();
  const remove = useDeleteActivity();
  const toast = useToast();

  function toggleDone(activity: Activity, done: boolean) {
    edit.mutate(
      { id: activity.id, done },
      { onError: (error) => toast({ message: error.message, tone: 'error' }) },
    );
  }

  function deleteActivity(activity: Activity) {
    remove.mutate(activity.id, {
      onSuccess: () => toast({ message: 'Activity deleted' }),
      onError: (error) => toast({ message: error.message, tone: 'error' }),
    });
  }

  const logButton = (
    <Button small icon={<Plus />} onClick={() => setAdding(true)}>
      Log activity
    </Button>
  );

  return (
    <Panel title="Timeline" aside={items.length > 0 ? logButton : undefined} label="Timeline">
      {items.length === 0 ? (
        <EmptyState title="No activities yet">{logButton}</EmptyState>
      ) : (
        <ol className={styles.list} aria-label="Timeline items">
          {items.map((item) =>
            item.kind === 'stage_change' ? (
              <li key={`s${item.stage_change.id}`} className={styles.item} data-kind="stage_change">
                <span
                  className={`${styles.icon} ${styles[item.stage_change.to_stage] ?? ''}`}
                  aria-hidden="true"
                >
                  {item.stage_change.to_stage === 'won' ? (
                    <Check size={16} />
                  ) : item.stage_change.to_stage === 'lost' ? (
                    <X size={16} />
                  ) : (
                    <ArrowRight size={16} />
                  )}
                </span>
                <div className={styles.body}>
                  <p className={styles.text}>
                    {stageChangeText(item.stage_change.from_stage, item.stage_change.to_stage)}
                  </p>
                  <p className={styles.meta}>
                    {show === 'deal' && (
                      <>
                        <Link to={`/deals/${item.stage_change.deal_id}`}>
                          {item.stage_change.deal_name}
                        </Link>
                        ,{' '}
                      </>
                    )}
                    {formatWhen(item.at)}
                  </p>
                </div>
              </li>
            ) : (
              <ActivityItem
                key={`a${item.activity.id}`}
                activity={item.activity}
                show={show}
                onEdit={() => setEditing(item.activity)}
                onDelete={() => deleteActivity(item.activity)}
                onDone={(done) => toggleDone(item.activity, done)}
              />
            ),
          )}
        </ol>
      )}
      <ActivityForm open={adding} onOpenChange={setAdding} context={context} />
      <ActivityForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        context={context}
        activity={editing ?? undefined}
      />
    </Panel>
  );
}

interface ItemProps {
  activity: Activity;
  show: 'deal' | 'contact';
  onEdit: () => void;
  onDelete: () => void;
  onDone: (done: boolean) => void;
}

function ActivityItem({ activity, show, onEdit, onDelete, onDone }: ItemProps) {
  // Ticks at once; the saved value replaces it when the timeline reloads.
  const [done, setDone] = useState(activity.done);
  const [savedDone, setSavedDone] = useState(activity.done);
  if (activity.done !== savedDone) {
    setSavedDone(activity.done);
    setDone(activity.done);
  }
  const Icon = ICONS[activity.type];
  const link =
    show === 'deal'
      ? activity.deal_id !== null && { to: `/deals/${activity.deal_id}`, name: activity.deal_name }
      : activity.contact_id !== null && {
          to: `/contacts/${activity.contact_id}`,
          name: activity.contact_name,
        };
  return (
    <li className={styles.item} data-kind="activity">
      <span className={styles.icon} aria-hidden="true">
        <Icon size={16} />
      </span>
      <div className={styles.body}>
        <p className={styles.text}>{activity.description}</p>
        <p className={styles.meta}>
          {link && (
            <>
              <Link to={link.to}>{link.name}</Link>,{' '}
            </>
          )}
          {formatWhen(activity.occurred_at)}
        </p>
        <AddedBy record={activity} brief />
        {activity.follow_up_date && (
          <label className={`${styles.followUp} ${activity.overdue ? styles.overdue : ''}`}>
            <input
              type="checkbox"
              checked={done}
              onChange={(e) => {
                setDone(e.target.checked);
                onDone(e.target.checked);
              }}
            />
            <span>Follow up {formatDate(activity.follow_up_date)}</span>
            <span className="visually-hidden">, mark done</span>
          </label>
        )}
      </div>
      <RowMenu label={activity.description.slice(0, 40)} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}
