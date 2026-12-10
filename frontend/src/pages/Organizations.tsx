import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  deleteOrganization,
  organizationDeleteCheck,
  useOrganizations,
} from '../api/organizations';
import type { OrganizationRow } from '../api/types';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { DataTable, type ColumnSpec } from '../components/DataTable';
import { EmptyState } from '../components/EmptyState';
import { OrganizationForm } from '../components/OrganizationForm';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { websiteHref } from '../lib/links';
import { formatMoney } from '../lib/money';

export function Organizations() {
  const organizations = useOrganizations();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<OrganizationRow | null>(null);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);

  const columns = useMemo<ColumnSpec<OrganizationRow>[]>(
    () => [
      { id: 'name', header: 'Name', value: (o) => o.name, link: true },
      { id: 'industry', header: 'Industry', value: (o) => o.industry },
      {
        id: 'website',
        header: 'Website',
        value: (o) => o.website,
        cell: (o) =>
          o.website && (
            <a href={websiteHref(o.website)} target="_blank" rel="noreferrer">
              {o.website}
            </a>
          ),
      },
      { id: 'contacts', header: 'Contacts', value: (o) => o.contact_count, kind: 'number' },
      { id: 'open_deals', header: 'Open deals', value: (o) => o.open_deal_count, kind: 'number' },
      {
        id: 'open_value',
        header: 'Open pipeline',
        value: (o) => o.open_value_cents,
        kind: 'number',
        cell: (o) => formatMoney(o.open_value_cents),
      },
    ],
    [],
  );

  const addButton = (
    <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
      Add organization
    </Button>
  );

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies you sell to">
        {addButton}
      </PageHeader>
      <Panel>
        {organizations.isError ? (
          <EmptyState title={organizations.error.message} />
        ) : !organizations.data ? (
          <EmptyState title="Loading organizations" />
        ) : (
          <DataTable
            rows={organizations.data}
            columns={columns}
            searchColumns={['name', 'industry', 'website']}
            record={{ one: 'organization', many: 'organizations' }}
            rowHref={(o) => `/organizations/${o.id}`}
            rowLabel={(o) => o.name}
            onEdit={setEditing}
            onDelete={setDeleting}
            emptyAction={addButton}
          />
        )}
      </Panel>
      <OrganizationForm open={adding} onOpenChange={setAdding} />
      <OrganizationForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        organization={editing ?? undefined}
      />
      {deleting && (
        <ConfirmDelete
          kind="organization"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          check={organizationDeleteCheck}
          remove={deleteOrganization}
        />
      )}
    </>
  );
}
