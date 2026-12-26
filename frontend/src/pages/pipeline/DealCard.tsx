import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { memo } from 'react';
import { useNavigate } from 'react-router';

import type { DealRow } from '../../api/types';
import { LateBadge, ProbabilityPill } from '../../components/Badge';
import { formatDate, formatDayMonth } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import { isOpenStage } from '../../lib/stages';
import styles from './Pipeline.module.css';

export function cardId(dealId: number) {
  return `deal-${dealId}`;
}

export function CardContent({ deal }: { deal: DealRow }) {
  const open = isOpenStage(deal.stage);
  return (
    <>
      <div className={styles.cardTop}>
        <span className={styles.cardValue}>{formatMoney(deal.value_cents)}</span>
        <ProbabilityPill stage={deal.stage} probability={deal.probability} />
      </div>
      <p className={styles.cardName}>{deal.name}</p>
      <p className={styles.cardOrg}>{deal.organization_name}</p>
      {deal.close_date && (
        <div className={styles.cardFoot}>
          <span className={deal.late ? 'late' : undefined}>
            {open
              ? `Close ${formatDate(deal.close_date)}`
              : `Closed ${formatDayMonth(deal.close_date)}`}
          </span>
          {deal.late && <LateBadge />}
        </div>
      )}
    </>
  );
}

/** A card the board can drag. While it's being dragged it shows where it'll land. */
export const DealCard = memo(function DealCard({ deal }: { deal: DealRow }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardId(deal.id),
    data: { dealId: deal.id },
  });

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        className={styles.placeholder}
        style={{ transform: CSS.Translate.toString(transform), transition }}
      >
        Drop to move here
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={styles.card}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-roledescription="deal card"
      aria-label={`${deal.name}, ${deal.organization_name}, ${formatMoney(deal.value_cents)}`}
      data-deal-id={deal.id}
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === 'Enter' && !e.defaultPrevented) navigate(`/deals/${deal.id}`);
      }}
    >
      <span className={styles.dragHandle} aria-hidden="true" data-testid="drag-handle">
        <GripVertical size={20} />
      </span>
      <CardContent deal={deal} />
    </div>
  );
});
