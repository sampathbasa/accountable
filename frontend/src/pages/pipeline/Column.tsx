import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';

import type { DealRow } from '../../api/types';
import { formatDayMonth } from '../../lib/dates';
import { formatMoneyShort } from '../../lib/money';
import { boardCutoff } from '../../lib/rules';
import { STAGE_COLORS, STAGE_LABELS, isOpenStage, type Stage } from '../../lib/stages';
import { cardId, DealCard } from './DealCard';
import styles from './Pipeline.module.css';

export function columnId(stage: Stage) {
  return `column-${stage}`;
}

interface Props {
  stage: Stage;
  /** The cards to show, after any search. */
  cards: DealRow[];
  count: number;
  valueCents: number;
  expectedCents: number;
  hiddenCount: number;
  today: string;
  onAdd: (stage: Stage) => void;
}

export function Column({
  stage,
  cards,
  count,
  valueCents,
  expectedCents,
  hiddenCount,
  today,
  onAdd,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage), data: { stage } });
  const colors = STAGE_COLORS[stage];
  const open = isOpenStage(stage);

  return (
    <section
      className={`${styles.column} ${open ? '' : styles.closedColumn}`}
      aria-label={`${STAGE_LABELS[stage]} column`}
    >
      <header
        className={styles.columnHead}
        style={{ background: colors.solid, color: colors.solidText }}
      >
        <div className={styles.columnTitle}>
          <h2>{STAGE_LABELS[stage]}</h2>
          <span className={styles.columnCount} aria-label={`${count} deals`}>
            {count}
          </span>
        </div>
        <p className={styles.columnValue}>{formatMoneyShort(valueCents)}</p>
        <p className={styles.columnSub}>
          {open ? `${formatMoneyShort(expectedCents)} expected` : 'Last 90 days'}
        </p>
      </header>

      {open && (
        <button type="button" className={styles.addCard} onClick={() => onAdd(stage)}>
          <Plus size={16} aria-hidden="true" /> Add deal
          <span className="visually-hidden"> in {STAGE_LABELS[stage]}</span>
        </button>
      )}

      <SortableContext
        id={columnId(stage)}
        items={cards.map((c) => cardId(c.id))}
        strategy={verticalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`${styles.cards} ${isOver && cards.length === 0 ? styles.cardsOver : ''}`}
        >
          {cards.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>

      {!open && (
        <p className={styles.columnNote}>
          {hiddenCount > 0 ? (
            <>
              {hiddenCount} more {hiddenCount === 1 ? 'is' : 'are'} in{' '}
              <Link to={`/deals?stage=${stage}`}>Deals</Link>
            </>
          ) : (
            <>
              Closed before {formatDayMonth(boardCutoff(today))}: see{' '}
              <Link to={`/deals?stage=${stage}`}>Deals</Link>
            </>
          )}
        </p>
      )}
    </section>
  );
}
