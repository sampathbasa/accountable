import { Link } from 'react-router';

import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';

const SECTIONS = {
  deal: { label: 'deal', to: '/deals', name: 'Deals' },
  contact: { label: 'contact', to: '/contacts', name: 'Contacts' },
  organization: { label: 'organization', to: '/organizations', name: 'Organizations' },
} as const;

/** A page that doesn't exist, or a record that doesn't (404 from the API). */
export function NotFound({ kind }: { kind?: keyof typeof SECTIONS }) {
  if (kind) {
    const s = SECTIONS[kind];
    return (
      <>
        <PageHeader title={`No such ${s.label}`} />
        <Panel>
          <EmptyState title={`This ${s.label} doesn't exist. It may have been deleted.`}>
            <Link to={s.to}>Go to {s.name}</Link>
          </EmptyState>
        </Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Page not found" />
      <Panel>
        <EmptyState title="There's no page at this address.">
          <Link to="/">Go to the dashboard</Link>
        </EmptyState>
      </Panel>
    </>
  );
}
