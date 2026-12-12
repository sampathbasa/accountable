import { formatDate } from '../lib/dates';
import styles from './AddedBy.module.css';

interface Props {
  record: {
    created_by: string | null;
    updated_by: string | null;
    created_at?: string;
    updated_at?: string;
  };
  /** Only the "Added by" line, without a date. For an activity in a timeline. */
  brief?: boolean;
}

/** Records nobody signed in to add come from the sample data (R12.8). */
function who(email: string | null): string {
  return email ?? 'Sample data';
}

function line(label: string, email: string | null, stamp?: string): string {
  return stamp
    ? `${label} ${who(email)}, ${formatDate(stamp.slice(0, 10))}`
    : `${label} ${who(email)}`;
}

export function AddedBy({ record, brief }: Props) {
  return (
    <div className={brief ? styles.addedBy : `${styles.addedBy} ${styles.block}`}>
      <p>{line('Added by', record.created_by, record.created_at)}</p>
      {!brief && <p>{line('Last changed by', record.updated_by, record.updated_at)}</p>}
    </div>
  );
}
