import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { contactDeleteCheck, deleteContact, useContacts } from '../api/contacts';
import type { ContactRow, ContactStatus } from '../api/types';
import { STATUS_LABELS, StatusBadge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ContactForm } from '../components/ContactForm';
import { DataTable, type ColumnSpec } from '../components/DataTable';
import { EmptyState } from '../components/EmptyState';
import { FilterTabs } from '../components/FilterTabs';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { useUrlState } from '../lib/useUrlState';

const STATUSES: ContactStatus[] = ['lead', 'qualified', 'customer'];
const STATUS_ORDER: Record<ContactStatus, number> = { lead: 0, qualified: 1, customer: 2 };

export function Contacts() {
  const contacts = useContacts();
  const { params, set } = useUrlState();
  const status = STATUSES.find((s) => s === params.get('status')) ?? null;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [deleting, setDeleting] = useState<ContactRow | null>(null);

  const columns = useMemo<ColumnSpec<ContactRow>[]>(
    () => [
      { id: 'name', header: 'Name', value: (c) => c.name, link: true },
      { id: 'organization', header: 'Organization', value: (c) => c.organization_name },
      { id: 'job_title', header: 'Job title', value: (c) => c.job_title },
      {
        id: 'email',
        header: 'Email',
        value: (c) => c.email,
        cell: (c) => c.email && <a href={`mailto:${c.email}`}>{c.email}</a>,
      },
      { id: 'phone', header: 'Phone', value: (c) => c.phone },
      {
        id: 'status',
        header: 'Status',
        value: (c) => STATUS_ORDER[c.status],
        kind: 'number',
        cell: (c) => <StatusBadge status={c.status} />,
      },
    ],
    [],
  );

  const all = contacts.data ?? [];
  const tabs = [
    { value: null, label: 'All', count: all.length },
    ...STATUSES.map((s) => ({
      value: s,
      label: STATUS_LABELS[s],
      count: all.filter((c) => c.status === s).length,
    })),
  ];
  const rows = status ? all.filter((c) => c.status === status) : all;

  const addButton = (
    <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
      Add contact
    </Button>
  );

  return (
    <>
      <PageHeader title="Contacts" subtitle="The people you talk to">
        {addButton}
      </PageHeader>
      <Panel>
        {contacts.isError ? (
          <EmptyState title={contacts.error.message} />
        ) : !contacts.data ? (
          <EmptyState title="Loading contacts" />
        ) : (
          <DataTable
            rows={rows}
            totalRows={all.length}
            columns={columns}
            searchColumns={['name', 'organization', 'job_title', 'email', 'phone']}
            record={{ one: 'contact', many: 'contacts' }}
            rowHref={(c) => `/contacts/${c.id}`}
            rowLabel={(c) => c.name}
            onEdit={setEditing}
            onDelete={setDeleting}
            emptyAction={addButton}
            toolbar={
              <FilterTabs
                label="Status"
                tabs={tabs}
                value={status}
                onChange={(v) => set({ status: v })}
              />
            }
          />
        )}
      </Panel>
      <ContactForm open={adding} onOpenChange={setAdding} />
      <ContactForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        contact={editing ?? undefined}
      />
      {deleting && (
        <ConfirmDelete
          kind="contact"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          check={contactDeleteCheck}
          remove={deleteContact}
        />
      )}
    </>
  );
}
