import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  type CollisionDetection,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { DealRow, Pipeline } from '../../api/types';
import { STAGE_LABELS, STAGES, type Stage } from '../../lib/stages';
import { Column } from './Column';
import { CardContent } from './DealCard';
import styles from './Pipeline.module.css';
import { useMoveDeal } from './useMoveDeal';

type Columns = Record<Stage, DealRow[]>;

interface DragState {
  columns: Columns;
  dealId: number;
  fromStage: Stage;
  fromIndex: number;
}

function toColumns(board: Pipeline): Columns {
  const result = {} as Columns;
  for (const stage of STAGES)
    result[stage] = board.columns.find((c) => c.stage === stage)?.cards ?? [];
  return result;
}

function dealIdOf(id: UniqueIdentifier): number | null {
  const match = /^deal-(\d+)$/.exec(String(id));
  return match ? Number(match[1]) : null;
}

function stageOfColumnId(id: UniqueIdentifier): Stage | null {
  const match = /^column-(\w+)$/.exec(String(id));
  return match ? (match[1] as Stage) : null;
}

function findStage(columns: Columns, dealId: number): Stage | null {
  return STAGES.find((s) => columns[s].some((d) => d.id === dealId)) ?? null;
}

export function matchesSearch(deal: DealRow, search: string): boolean {
  const needle = search.trim().toLocaleLowerCase();
  if (!needle) return true;
  return (
    deal.name.toLocaleLowerCase().includes(needle) ||
    deal.organization_name.toLocaleLowerCase().includes(needle)
  );
}

/**
 * The `index` the move route expects: a place among every shown card in the column, without
 * the moving one. With a search hiding cards, the card goes just after the visible card above
 * it, or just before the visible card below it when it's at the top.
 */
export function dropIndex(column: DealRow[], dealId: number, search: string): number {
  const others = column.filter((d) => d.id !== dealId);
  const at = column.findIndex((d) => d.id === dealId);
  if (!search.trim()) return at;
  const visible = column.filter((d) => d.id === dealId || matchesSearch(d, search));
  const pos = visible.findIndex((d) => d.id === dealId);
  const above = visible[pos - 1];
  const below = visible[pos + 1];
  if (above) return others.indexOf(above) + 1;
  if (below) return others.indexOf(below);
  return at;
}

/**
 * Left and right jump to the next column's list; up and down move within a column as dnd-kit's
 * sortable keyboard support does.
 */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight')
    return sortableKeyboardCoordinates(event, args);
  const { droppableRects, droppableContainers, collisionRect } = args.context;
  if (!collisionRect) return undefined;
  const columns = droppableContainers
    .getEnabled()
    .filter((c) => String(c.id).startsWith('column-'))
    .map((c) => ({ id: c.id, rect: droppableRects.get(c.id) }))
    .filter((c): c is { id: UniqueIdentifier; rect: NonNullable<typeof c.rect> } => !!c.rect)
    .sort((a, b) => a.rect.left - b.rect.left);
  const centre = collisionRect.left + collisionRect.width / 2;
  const current = columns.findIndex(
    (c) => centre >= c.rect.left && centre <= c.rect.left + c.rect.width,
  );
  const next = columns[current + (event.code === 'ArrowRight' ? 1 : -1)];
  if (current < 0 || !next) return undefined;
  event.preventDefault();
  return { x: next.rect.left, y: next.rect.top };
};

interface Props {
  board: Pipeline;
  search: string;
  today: string;
  onAdd: (stage: Stage) => void;
}

export function Board({ board, search, today, onAdd }: Props) {
  const move = useMoveDeal();
  const [drag, setDrag] = useState<DragState | null>(null);
  // While a drag is on, render from a copy so a refetch can't move cards under the pointer.
  const columns = useMemo(() => drag?.columns ?? toColumns(board), [drag, board]);

  // Right after a card changes column, keep the last target for a frame. Without this the
  // layout shift makes the card look over the old column, it moves back, and so on without end
  // (the fix from dnd-kit's multi-container example).
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedColumn = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      movedColumn.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [drag]);

  const collisions: CollisionDetection = useCallback((args) => {
    if (movedColumn.current && lastOverId.current !== null) return [{ id: lastOverId.current }];
    const under = pointerWithin(args);
    const found = under.length === 0 ? closestCorners(args) : under;
    const cards = found.filter((c) => String(c.id).startsWith('deal-'));
    const result = cards.length > 0 ? cards : found;
    if (result.length > 0) lastOverId.current = result[0].id;
    return result;
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  );

  const byId = useMemo(() => {
    const map = new Map<number, DealRow>();
    for (const stage of STAGES) for (const d of columns[stage]) map.set(d.id, d);
    return map;
  }, [columns]);

  function overStage(cols: Columns, overId: UniqueIdentifier): Stage | null {
    const asColumn = stageOfColumnId(overId);
    if (asColumn) return asColumn;
    const overDeal = dealIdOf(overId);
    return overDeal === null ? null : findStage(cols, overDeal);
  }

  function onDragStart({ active }: DragStartEvent) {
    const dealId = dealIdOf(active.id);
    if (dealId === null) return;
    const cols = toColumns(board);
    const fromStage = findStage(cols, dealId)!;
    setDrag({
      columns: cols,
      dealId,
      fromStage,
      fromIndex: cols[fromStage].findIndex((d) => d.id === dealId),
    });
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!drag || !over) return;
    const toStage = overStage(drag.columns, over.id);
    const fromStage = findStage(drag.columns, drag.dealId);
    if (!toStage || !fromStage) return;
    if (toStage === fromStage) return;
    const card = drag.columns[fromStage].find((d) => d.id === drag.dealId)!;
    const target = drag.columns[toStage].filter((d) => d.id !== drag.dealId);
    const overDeal = dealIdOf(over.id);
    let at = overDeal === null ? target.length : target.findIndex((d) => d.id === overDeal);
    if (at < 0) at = target.length;
    // Below the middle of the card it's over: land after it.
    const activeTop = active.rect.current.translated?.top ?? 0;
    if (overDeal !== null && activeTop > over.rect.top + over.rect.height / 2) at += 1;
    movedColumn.current = true;
    setDrag({
      ...drag,
      columns: {
        ...drag.columns,
        [fromStage]: drag.columns[fromStage].filter((d) => d.id !== drag.dealId),
        [toStage]: [...target.slice(0, at), card, ...target.slice(at)],
      },
    });
  }

  function onDragEnd({ over }: DragEndEvent) {
    if (!drag) return;
    const current = drag;
    setDrag(null);
    if (!over) return;
    const stage = findStage(current.columns, current.dealId);
    if (!stage) return;
    let column = current.columns[stage];
    const overDeal = dealIdOf(over.id);
    // The card takes the place of the card it's over, as the sortable list shows it.

    if (overDeal !== null && overDeal !== current.dealId && column.some((d) => d.id === overDeal)) {
      column = arrayMove(
        column,
        column.findIndex((d) => d.id === current.dealId),
        column.findIndex((d) => d.id === overDeal),
      );
    }
    const index = dropIndex(column, current.dealId, search);
    if (stage === current.fromStage && index === current.fromIndex) return;
    const deal = byId.get(current.dealId)!;
    move(current.dealId, deal.name, stage, index);
  }

  const nameOf = (id: UniqueIdentifier) => {
    const dealId = dealIdOf(id);
    return (dealId !== null && byId.get(dealId)?.name) || 'The deal';
  };
  const placeOf = (id: UniqueIdentifier | undefined) => {
    if (id === undefined) return 'nowhere';
    const stage =
      stageOfColumnId(id) ?? (dealIdOf(id) !== null ? findStage(columns, dealIdOf(id)!) : null);
    return stage ? STAGE_LABELS[stage] : 'nowhere';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)} in ${placeOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} is over ${placeOf(over.id)}.`
        : `${nameOf(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped in ${placeOf(over.id)}.`
        : `${nameOf(active.id)} was not moved.`,
    onDragCancel: ({ active }) => `Move cancelled. ${nameOf(active.id)} is back where it was.`,
  };

  const active = drag ? byId.get(drag.dealId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisions}
      autoScroll={{ threshold: { x: 0.2, y: 0.2 }, acceleration: 12, interval: 5 }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{ announcements }}
    >
      <p className={styles.dragHint}>Drag a card by its grip to move it to another stage.</p>
      <div className={`${styles.board} ${drag ? styles.boardDragging : ''}`}>
        {STAGES.map((stage) => {
          const figures = board.columns.find((c) => c.stage === stage)!;
          const cards = columns[stage].filter(
            (d) => d.id === drag?.dealId || matchesSearch(d, search),
          );
          return (
            <Column
              key={stage}
              stage={stage}
              cards={cards}
              count={figures.count}
              valueCents={figures.value_cents}
              expectedCents={figures.expected_cents}
              hiddenCount={figures.hidden_count}
              today={today}
              onAdd={onAdd}
            />
          );
        })}
      </div>
      <DragOverlay>
        {active ? (
          <div className={`${styles.card} ${styles.overlay}`}>
            <CardContent deal={active} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
