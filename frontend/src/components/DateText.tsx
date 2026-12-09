import { formatDate } from '../lib/dates';
import { LateBadge } from './Badge';

interface Props {
  date: string | null;
  late?: boolean;
  /** Shown when there's no date. */
  empty?: string;
  prefix?: string;
}

export function DateText({ date, late, empty = '', prefix = '' }: Props) {
  if (!date) return <span className="secondary">{empty}</span>;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span className={`mono ${late ? 'late' : ''}`}>
        {prefix}
        {formatDate(date)}
      </span>
      {late && <LateBadge />}
    </span>
  );
}
