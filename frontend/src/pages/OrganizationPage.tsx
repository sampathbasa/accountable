import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { deleteOrganization, organizationDeleteCheck, useOrganization } from '../api/organizations';
import { AddedBy } from '../components/AddedBy';
import { StageBadge, StatusBadge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ContactForm } from '../components/ContactForm';
import { DateText } from '../components/DateText';
import { DealForm } from '../components/DealForm';
import { Details, RecordLayout } from '../components/Details';
import { EmptyState } from '../components/EmptyState';
import { OrganizationForm } from '../components/OrganizationForm';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { formatDate } from '../lib/dates';
import { websiteHref } from '../lib/links';
import { formatMoney } from '../lib/money';
import { NotFound } from './NotFound';
import styles from './RecordPage.module.css';
import { isNotFound, useRecordId } from './useRecordId';

export function OrganizationPage() {
  const id = useRecordId();
  const navigate = useNavigate();
  const query = useOrganization(id);
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'contact' | 'deal' | null>(null);

  if (isNotFound(query.error, id)) return <NotFound kind="organization" />;
  if (query.isError) return <EmptyState title={query.error.message} />;
  const org = query.data;
  if (!org) return <EmptyState title="Loading" />;
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <PageHeader title={org.name} subtitle={org.industry ?? 'Organization'}>
        <Button icon={<Pencil />} onClick={() => setDialog('edit')}>
          Edit
        </Button>
        <Button icon={<Trash2 />} onClick={() => setDialog('delete')}>
          Delete
        </Button>
      </PageHeader>
      <RecordLayout
        left={
          <Panel title="Details">
            <Details
              items={[
                {
                  label: 'Website',
                  value: org.website && (
                    <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
                      {org.website}
                    </a>
                  ),
                },
                { label: 'Industry', value: org.industry },
                { label: 'Notes', value: org.notes },
                { label: 'Added', value: formatDate(org.created_at.slice(0, 10)) },
              ]}
            />
            <AddedBy record={org} />
          </Panel>
        }
        right={
          <>
            <Panel
              title="Contacts"
              label="Contacts"
              aside={
                <Button small icon={<Plus />} onClick={() => setDialog('contact')}>
                  Add contact
                </Button>
              }
            >
              {org.contacts.length === 0 ? (
                <EmptyState title="No contacts yet" />
              ) : (
                <ul className={styles.rows}>
                  {org.contacts.map((c) => (
                    <li key={c.id} className={styles.row}>
                      <Link to={`/contacts/${c.id}`} className={styles.rowName}>
                        {c.name}
                      </Link>
                      <span className="secondary">{c.job_title}</span>
                      <StatusBadge status={c.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              title="Deals"
              label="Deals"
              aside={
                <Button small icon={<Plus />} onClick={() => setDialog('deal')}>
                  Add deal
                </Button>
              }
            >
              {org.deals.length === 0 ? (
                <EmptyState title="No deals yet" />
              ) : (
                <ul className={styles.rows}>
                  {org.deals.map((d) => (
                    <li key={d.id} className={styles.row}>
                      <Link to={`/deals/${d.id}`} className={styles.rowName}>
                        {d.name}
                      </Link>
                      <StageBadge stage={d.stage} />
                      <span className="mono">{formatMoney(d.value_cents)}</span>
                      <DateText date={d.close_date} late={d.late} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        }
      />
      <OrganizationForm open={dialog === 'edit'} onOpenChange={close} organization={org} />
      <ContactForm open={dialog === 'contact'} onOpenChange={close} organizationId={org.id} />
      <DealForm open={dialog === 'deal'} onOpenChange={close} organizationId={org.id} />
      <ConfirmDelete
        kind="organization"
        id={org.id}
        name={org.name}
        open={dialog === 'delete'}
        onOpenChange={close}
        check={organizationDeleteCheck}
        remove={deleteOrganization}
        onDeleted={() => navigate('/organizations')}
      />
    </>
  );
}
