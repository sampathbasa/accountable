import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { useUrlState } from '../lib/useUrlState';
import { Button } from './Button';
import styles from './DataTable.module.css';
import { EmptyState } from './EmptyState';
import { RowMenu } from './RowMenu';
import { SearchBox } from './SearchBox';

export interface ColumnSpec<T> {
  id: string;
  header: string;
  /** The value used to sort and to search. Null and empty text sort last either way. */
  value: (row: T) => string | number | null;
  cell?: (row: T) => ReactNode;
  kind?: 'text' | 'number';
  /** Render the cell as a link to the row's page, so rows are reachable by keyboard. */
  link?: boolean;
}

interface Props<T extends { id: number }> {
  rows: T[];
  columns: ColumnSpec<T>[];
  /** Ids of the columns the search box covers. */
  searchColumns: string[];
  record: { one: string; many: string };
  rowHref: (row: T) => string;
  rowLabel: (row: T) => string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Filter tabs or other controls beside the search box. */
  toolbar?: ReactNode;
  /** Shown when there are no rows at all, such as an Add button. */
  emptyAction?: ReactNode;
  /** Rows before a filter tab was applied, so "No deals yet" isn't shown for an empty tab. */
  totalRows?: number;
}

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

function blank(value: unknown) {
  return value === null || value === undefined || value === '';
}

export function DataTable<T extends { id: number }>({
  rows,
  columns,
  searchColumns,
  record,
  rowHref,
  rowLabel,
  onEdit,
  onDelete,
  toolbar,
  emptyAction,
  totalRows,
}: Props<T>) {
  const navigate = useNavigate();
  const { params, set } = useUrlState();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const [shownQ, setShownQ] = useState(q);
  if (q !== shownQ) {
    // The URL changed, for example with Back: show its search.
    setShownQ(q);
    setText(q);
  }

  const sortId = params.get('sort') ?? 'name';
  const sorting: SortingState = useMemo(
    () => [{ id: sortId, desc: params.get('dir') === 'desc' }],
    [sortId, params],
  );

  function onSortingChange(updater: Updater<SortingState>) {
    const next = typeof updater === 'function' ? updater(sorting) : updater;
    const first = next[0];
    set({ sort: first?.id ?? null, dir: first?.desc ? 'desc' : null });
  }

  const tableColumns = useMemo<ColumnDef<typeof features, T, unknown>[]>(
    () =>
      columns.map((spec) => ({
        id: spec.id,
        header: spec.header,
        accessorFn: (row: T) => {
          const v = spec.value(row);
          return blank(v) ? undefined : v;
        },
        sortUndefined: 'last' as const,
        sortDescFirst: false,
        sortFn:
          spec.kind === 'number'
            ? (a, b, id) => (a.getValue(id) as number) - (b.getValue(id) as number)
            : (a, b, id) => collator.compare(String(a.getValue(id)), String(b.getValue(id))),
      })),
    [columns],
  );

  const searched = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    if (!needle) return rows;
    const specs = columns.filter((c) => searchColumns.includes(c.id));
    return rows.filter((row) =>
      specs.some((spec) =>
        String(spec.value(row) ?? '')
          .toLocaleLowerCase()
          .includes(needle),
      ),
    );
  }, [rows, q, columns, searchColumns]);

  const table = useTable({
    features,
    columns: tableColumns,
    data: searched,
    state: { sorting },
    onSortingChange,
    enableSortingRemoval: false,
    enableMultiSort: false,
    getRowId: (row: T) => String(row.id),
  });

  const specById = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);
  const hasRows = (totalRows ?? rows.length) > 0;

  function onSearch(value: string) {
    setText(value);
    set({ q: value || null });
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <SearchBox value={text} onChange={onSearch} placeholder={`Search ${record.many}`} />
        {toolbar}
      </div>

      {!hasRows ? (
        <EmptyState title={`No ${record.many} yet`}>{emptyAction}</EmptyState>
      ) : searched.length === 0 ? (
        <EmptyState title={q ? `No ${record.many} match "${q}"` : `No ${record.many} here`}>
          {q && <Button onClick={() => onSearch('')}>Clear search</Button>}
        </EmptyState>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const spec = specById.get(header.column.id)!;
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={spec.kind === 'number' ? styles.number : undefined}
                        aria-sort={
                          sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                        }
                      >
                        <button
                          type="button"
                          className={styles.sort}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {spec.header}
                          {sorted === 'asc' && <ArrowUp size={14} aria-label="sorted ascending" />}
                          {sorted === 'desc' && (
                            <ArrowDown size={14} aria-label="sorted descending" />
                          )}
                        </button>
                      </th>
                    );
                  })}
                  <th className={styles.menuCell}>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => {
                const item = row.original;
                return (
                  <tr
                    key={row.id}
                    className={styles.row}
                    onClick={(e) => {
                      const target = e.target as Element;
                      if (target.closest('a, button, [role="menuitem"], [role="menu"]')) return;
                      navigate(rowHref(item));
                    }}
                  >
                    {columns.map((spec) => {
                      const content = spec.cell ? spec.cell(item) : spec.value(item);
                      return (
                        <td
                          key={spec.id}
                          className={spec.kind === 'number' ? styles.number : undefined}
                        >
                          {spec.link ? (
                            <Link to={rowHref(item)} className={styles.name}>
                              {content}
                            </Link>
                          ) : (
                            content
                          )}
                        </td>
                      );
                    })}
                    <td className={styles.menuCell}>
                      <RowMenu
                        label={rowLabel(item)}
                        onEdit={() => onEdit(item)}
                        onDelete={() => onDelete(item)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
