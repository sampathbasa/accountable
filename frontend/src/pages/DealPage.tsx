import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { dealDeleteCheck, deleteDeal, useDeal, useEditDeal } from '../api/deals';
import { AddedBy } from '../components/AddedBy';
import { StageBadge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDelete } from '../components/ConfirmDelete';
import { DateText } from '../components/DateText';
import { DealForm } from '../components/DealForm';
import { Details, RecordLayout } from '../components/Details';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { StageControl } from '../components/StageControl';
import { Timeline } from '../components/Timeline';
import { useToast } from '../components/Toaster';
import { useCustomerOffer } from '../components/useCustomerOffer';
import { formatMoney } from '../lib/money';
import { STAGE_LABELS, type Stage } from '../lib/stages';
import { NotFound } from './NotFound';
import { isNotFound, useRecordId } from './useRecordId';

export function DealPage() {
  const id = useRecordId();
  const navigate = useNavigate();
  const query = useDeal(id);
  const edit = useEditDeal();
  const toast = useToast();
  const offer = useCustomerOffer();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);

  if (isNotFound(query.error, id)) return <NotFound kind="deal" />;
  if (query.isError) return <EmptyState title={query.error.message} />;
  const deal = query.data;
  if (!deal) return <EmptyState title="Loading" />;
  const close = (open: boolean) => !open && setDialog(null);

  function changeStage(stage: Stage) {
    edit.mutate(
      { id: deal!.id, stage },
      {
        onSuccess: (saved) => {
          toast({ message: `Moved to ${STAGE_LABELS[stage]}` });
          offer(saved);
        },
        onError: (error) => toast({ message: error.message, tone: 'error' }),
      },
    );
  }

  return (
    <>
      <PageHeader
        title={deal.name}
        subtitle={deal.organization_name}
        badge={<StageBadge stage={deal.stage} />}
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
          <>
            <Panel title="Details">
              <Details
                items={[
                  {
                    label: 'Organization',
                    value: (
                      <Link to={`/organizations/${deal.organization_id}`}>
                        {deal.organization_name}
                      </Link>
                    ),
                  },
                  {
                    label: 'Main contact',
                    value: deal.main_contact_id && (
                      <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
                    ),
                  },
                  {
                    label: 'Value',
                    value: <span className="mono">{formatMoney(deal.value_cents)}</span>,
                  },
                  {
                    label: 'Probability',
                    value: (
                      <span className="mono" data-testid="deal-probability">
                        {deal.probability}%
                      </span>
                    ),
                  },
                  {
                    label: 'Expected revenue',
                    value: <span className="mono">{formatMoney(deal.expected_cents)}</span>,
                  },
                  {
                    label: 'Close date',
                    value: deal.close_date && <DateText date={deal.close_date} late={deal.late} />,
                  },
                ]}
              />
              <AddedBy record={deal} />
            </Panel>
            <Panel title="Stage">
              <StageControl stage={deal.stage} onChange={changeStage} disabled={edit.isPending} />
            </Panel>
          </>
        }
        right={<Timeline items={deal.timeline} show="contact" context={{ from: 'deal', deal }} />}
      />
      <DealForm open={dialog === 'edit'} onOpenChange={close} deal={deal} />
      <ConfirmDelete
        kind="deal"
        id={deal.id}
        name={deal.name}
        open={dialog === 'delete'}
        onOpenChange={close}
        check={dealDeleteCheck}
        remove={deleteDeal}
        onDeleted={() => navigate('/deals')}
      />
    </>
  );
}
