import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertDialog } from 'radix-ui';
import { useState } from 'react';
import { Link } from 'react-router';

import type { ApiError } from '../api/client';
import type { DeleteCheck } from '../api/types';
import { Button } from './Button';
import styles from './ConfirmDelete.module.css';
import dialogStyles from './Dialog.module.css';
import { useToast } from './Toaster';

export type RecordKind = 'organization' | 'contact' | 'deal';

interface Props {
  kind: RecordKind;
  id: number;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  check: (id: number) => Promise<DeleteCheck>;
  remove: (id: number) => Promise<void>;
  onDeleted?: () => void;
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function list(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** The sentence about what goes with the record, from the delete-check counts. */
export function describeDelete(
  kind: RecordKind,
  check: Extract<DeleteCheck, { blocked: false }>,
): string {
  const { deletes, keeps } = check;
  const parts: string[] = [];
  if (deletes.contacts) parts.push(plural(deletes.contacts, 'contact', 'contacts'));
  if (deletes.deals) parts.push(plural(deletes.deals, 'deal', 'deals'));
  if (deletes.activities) parts.push(plural(deletes.activities, 'activity', 'activities'));
  if (kind === 'deal' && deletes.stage_changes) parts.push('its stage history');

  const sentences = [
    parts.length ? `This also deletes ${list(parts)}.` : 'Nothing else is deleted.',
  ];
  const kept = keeps.activities;
  if (kept) {
    const subject = plural(kept, 'activity', 'activities');
    const verb = kept === 1 ? 'stays' : 'stay';
    if (kind === 'organization') {
      sentences.push(
        `${subject} ${verb}, because ${kept === 1 ? "it's" : "they're"} also linked to another organization's contact or deal.`,
      );
    } else if (kind === 'contact') {
      sentences.push(`${subject} ${verb} on ${kept === 1 ? 'its deal' : 'their deals'}.`);
    } else {
      sentences.push(`${subject} ${verb} on ${kept === 1 ? 'its contact' : 'their contacts'}.`);
    }
  }
  return sentences.join(' ');
}

const LABELS: Record<RecordKind, string> = {
  organization: 'organization',
  contact: 'contact',
  deal: 'deal',
};
const TITLE_CASE: Record<RecordKind, string> = {
  organization: 'Organization',
  contact: 'Contact',
  deal: 'Deal',
};

export function ConfirmDelete({
  kind,
  id,
  name,
  open,
  onOpenChange,
  check,
  remove,
  onDeleted,
}: Props) {
  const client = useQueryClient();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const query = useQuery({
    queryKey: ['delete-check', kind, id],
    queryFn: () => check(id),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const result = open ? query.data : undefined;

  async function confirm() {
    setDeleting(true);
    try {
      await remove(id);
      onOpenChange(false);
      onDeleted?.();
      // Everything but the deleted record and this check, which would answer 404 if refetched
      // while their screen is still on its way out.
      await client.invalidateQueries({
        predicate: (q) => {
          const [key, a, b] = q.queryKey as unknown[];
          return !(key === kind && a === id) && !(key === 'delete-check' && a === kind && b === id);
        },
      });
      toast({ message: `${TITLE_CASE[kind]} deleted` });
    } catch (error) {
      toast({ message: (error as ApiError).message, tone: 'error' });
      await query.refetch();
    } finally {
      setDeleting(false);
    }
  }

  const blocked = result?.blocked ? result : null;

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={dialogStyles.overlay} />
        <AlertDialog.Content className={dialogStyles.content}>
          <AlertDialog.Title className={dialogStyles.title}>
            {blocked ? `${name} can't be deleted yet` : `Delete ${name}?`}
          </AlertDialog.Title>
          <AlertDialog.Description className={dialogStyles.description}>
            {query.isError
              ? (query.error as ApiError).message
              : !result
                ? 'Checking what else this would delete.'
                : blocked
                  ? blocked.message
                  : describeDelete(kind, result as Extract<DeleteCheck, { blocked: false }>)}
          </AlertDialog.Description>

          {blocked && (
            <ul className={styles.blocking}>
              {blocked.blocking.map((b) => (
                <li key={b.deal_id}>
                  <Link to={`/deals/${b.deal_id}`} onClick={() => onOpenChange(false)}>
                    {b.deal_name}
                  </Link>
                  <span className="secondary">
                    {kind === 'organization'
                      ? ` at ${b.deal_organization_name}, main contact ${b.contact_name}`
                      : ` at ${b.deal_organization_name}`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className={dialogStyles.actions}>
            {blocked || query.isError ? (
              <AlertDialog.Cancel asChild>
                <Button>Close</Button>
              </AlertDialog.Cancel>
            ) : (
              <>
                <AlertDialog.Cancel asChild>
                  <Button>Cancel</Button>
                </AlertDialog.Cancel>
                <Button variant="danger" onClick={confirm} disabled={!result || deleting}>
                  Delete {LABELS[kind]}
                </Button>
              </>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
