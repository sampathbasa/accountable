import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { dealDeleteCheck, deleteDeal, useDeals } from '../api/deals';
import type { DealRow } from '../api/types';
import { StageBadge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { DataTable, type ColumnSpec } from '../components/DataTable';
import { DateText } from '../components/DateText';
import { DealForm } from '../components/DealForm';
import { EmptyState } from '../components/EmptyState';
import { FilterTabs } from '../components/FilterTabs';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { formatMoney } from '../lib/money';
import { STAGE_LABELS, STAGES, isOpenStage, type Stage } from '../lib/stages';
import { useUrlState } from '../lib/useUrlState';

type Filter = 'open' | Stage | 'late';
const FILTERS: Filter[] = ['open', ...STAGES, 'late'];

function matches(deal: DealRow, filter: Filter | null): boolean {
  if (filter === null) return true;
  if (filter === 'open') return isOpenStage(deal.stage);
  if (filter === 'late') return deal.late;
  return deal.stage === filter;
}

export function Deals() {
  const deals = useDeals();
  const { params, set } = useUrlState();
  const filter = FILTERS.find((f) => f === params.get('stage')) ?? null;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<DealRow | null>(null);
  const [deleting, setDeleting] = useState<DealRow | null>(null);

  const columns = useMemo<ColumnSpec<DealRow>[]>(
    () => [
      { id: 'name', header: 'Name', value: (d) => d.name, link: true },
      { id: 'organization', header: 'Organization', value: (d) => d.organization_name },
      { id: 'main_contact', header: 'Main contact', value: (d) => d.main_contact_name },
      {
        id: 'stage',
        header: 'Stage',
        value: (d) => STAGES.indexOf(d.stage),
        kind: 'number',
        cell: (d) => <StageBadge stage={d.stage} />,
      },
      {
        id: 'value',
        header: 'Value',
        value: (d) => d.value_cents,
        kind: 'number',
        cell: (d) => formatMoney(d.value_cents),
      },
      {
        id: 'probability',
        header: 'Probability',
        value: (d) => d.probability,
        kind: 'number',
        cell: (d) => `${d.probability}%`,
      },
      {
        id: 'expected',
        header: 'Expected revenue',
        value: (d) => d.expected_cents,
        kind: 'number',
        cell: (d) => formatMoney(d.expected_cents),
      },
      {
        id: 'close_date',
        header: 'Close date',
        value: (d) => d.close_date,
        cell: (d) => <DateText date={d.close_date} late={d.late} />,
      },
    ],
    [],
  );

  const all = deals.data ?? [];
  const tabs = [
    { value: null, label: 'All', count: all.length },
    ...FILTERS.map((f) => ({
      value: f,
      label: f === 'open' ? 'Open' : f === 'late' ? 'Late' : STAGE_LABELS[f],
      count: all.filter((d) => matches(d, f)).length,
    })),
  ];
  const rows = all.filter((d) => matches(d, filter));

  const addButton = (
    <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
      Add deal
    </Button>
  );

  return (
    <>
      <PageHeader title="Deals" subtitle="Every deal, open and closed">
        {addButton}
      </PageHeader>
      <Panel>
        {deals.isError ? (
          <EmptyState title={deals.error.message} />
        ) : !deals.data ? (
          <EmptyState title="Loading deals" />
        ) : (
          <DataTable
            rows={rows}
            totalRows={all.length}
            columns={columns}
            searchColumns={['name', 'organization', 'main_contact']}
            record={{ one: 'deal', many: 'deals' }}
            rowHref={(d) => `/deals/${d.id}`}
            rowLabel={(d) => d.name}
            onEdit={setEditing}
            onDelete={setDeleting}
            emptyAction={addButton}
            toolbar={
              <FilterTabs
                label="Stage"
                tabs={tabs}
                value={filter}
                onChange={(v) => set({ stage: v })}
              />
            }
          />
        )}
      </Panel>
      <DealForm open={adding} onOpenChange={setAdding} />
      <DealForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        deal={editing ?? undefined}
      />
      {deleting && (
        <ConfirmDelete
          kind="deal"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          check={dealDeleteCheck}
          remove={deleteDeal}
        />
      )}
    </>
  );
}
