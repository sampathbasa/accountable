import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { contactDeleteCheck, deleteContact, useContact } from '../api/contacts';
import { AddedBy } from '../components/AddedBy';
import { StageBadge, StatusBadge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { ContactForm } from '../components/ContactForm';
import { DateText } from '../components/DateText';
import { Details, RecordLayout } from '../components/Details';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { Timeline } from '../components/Timeline';
import { formatMoney } from '../lib/money';
import { NotFound } from './NotFound';
import styles from './RecordPage.module.css';
import { isNotFound, useRecordId } from './useRecordId';

export function ContactPage() {
  const id = useRecordId();
  const navigate = useNavigate();
  const query = useContact(id);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);

  if (isNotFound(query.error, id)) return <NotFound kind="contact" />;
  if (query.isError) return <EmptyState title={query.error.message} />;
  const contact = query.data;
  if (!contact) return <EmptyState title="Loading" />;
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <PageHeader
        title={contact.name}
        subtitle={contact.job_title ?? 'Contact'}
        badge={<StatusBadge status={contact.status} />}
      >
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
                  label: 'Organization',
                  value: contact.organization_id && (
                    <Link to={`/organizations/${contact.organization_id}`}>
                      {contact.organization_name}
                    </Link>
                  ),
                },
                { label: 'Job title', value: contact.job_title },
                {
                  label: 'Email',
                  value: contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>,
                },
                { label: 'Phone', value: contact.phone },
              ]}
            />
            <AddedBy record={contact} />
          </Panel>
        }
        right={
          <>
            <Panel title="Deals" label="Deals">
              {contact.deals.length === 0 ? (
                <EmptyState title={`${contact.name} isn't the main contact on any deal`} />
              ) : (
                <ul className={styles.rows}>
                  {contact.deals.map((d) => (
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
            <Timeline
              items={contact.timeline}
              show="deal"
              context={{
                from: 'contact',
                contactId: contact.id,
                contactName: contact.name,
                deals: contact.deals,
              }}
            />
          </>
        }
      />
      <ContactForm open={dialog === 'edit'} onOpenChange={close} contact={contact} />
      <ConfirmDelete
        kind="contact"
        id={contact.id}
        name={contact.name}
        open={dialog === 'delete'}
        onOpenChange={close}
        check={contactDeleteCheck}
        remove={deleteContact}
        onDeleted={() => navigate('/contacts')}
      />
    </>
  );
}
