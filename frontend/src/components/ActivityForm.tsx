import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Phone, StickyNote } from 'lucide-react';
import { ToggleGroup } from 'radix-ui';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { useAddActivity, useEditActivity, type ActivityInput } from '../api/activities';
import { useContacts } from '../api/contacts';
import { useDeals } from '../api/deals';
import type { Activity, ActivityType, DealRow } from '../api/types';
import { isISODate, nowLocalDateTime } from '../lib/dates';
import styles from './ActivityForm.module.css';
import { Dialog } from './Dialog';
import { Field, formClass, inputClass, rowClass } from './Field';
import { FormActions } from './FormActions';
import { applyServerErrors, idOrNull } from './formUtils';
import { useToast } from './Toaster';

const LINK_MESSAGE = 'Choose a contact or a deal';
const DATE_MESSAGE = 'Enter a date like 9 Dec 2026';

export const activitySchema = z
  .object({
    type: z.enum(['note', 'call', 'email'], { error: 'Choose note, call or email' }),
    contact_id: z.string(),
    deal_id: z.string(),
    description: z
      .string()
      .trim()
      .min(1, 'Describe what happened')
      .max(5000, 'Describe what happened'),
    occurred_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, 'Enter when it happened'),
    follow_up_date: z.string().refine((v) => v === '' || isISODate(v), DATE_MESSAGE),
    done: z.boolean(),
  })
  .refine((v) => v.contact_id !== '' || v.deal_id !== '', {
    message: LINK_MESSAGE,
    path: ['contact_id'],
  });

type Values = z.input<typeof activitySchema>;
const FIELDS = [
  'type',
  'contact_id',
  'deal_id',
  'description',
  'occurred_at',
  'follow_up_date',
  'done',
] as const;

const TYPES: { value: ActivityType; label: string; icon: typeof StickyNote }[] = [
  { value: 'note', label: 'Note', icon: StickyNote },
  { value: 'call', label: 'Call', icon: Phone },
  { value: 'email', label: 'Email', icon: Mail },
];

export type ActivityContext =
  /** From a deal page: the deal is fixed and the contact starts as its main contact. */
  | { from: 'deal'; deal: DealRow }
  /** From a contact page: the contact is fixed; the deal is one of theirs, or none. */
  | { from: 'contact'; contactId: number; contactName: string; deals: DealRow[] }
  /** From the dashboard: both free, at least one required. */
  | { from: 'anywhere' };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: ActivityContext;
  activity?: Activity;
}

export function ActivityForm(props: Props) {
  const { open, onOpenChange, activity } = props;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? 'Edit activity' : 'Log activity'}
      description={
        activity
          ? 'Change what was recorded and save.'
          : 'Record a note, call or email, and a follow-up if one is due.'
      }
    >
      {open && <ActivityFormBody {...props} />}
    </Dialog>
  );
}

function editDefaults(activity: Activity): Values {
  return {
    type: activity.type,
    contact_id: String(activity.contact_id ?? ''),
    deal_id: String(activity.deal_id ?? ''),
    description: activity.description,
    occurred_at: activity.occurred_at.slice(0, 16),
    follow_up_date: activity.follow_up_date ?? '',
    done: activity.done,
  };
}

/** A new activity starts linked to the page it's logged from. */
function addDefaults(context: ActivityContext): Values {
  const blank = {
    type: 'note',
    description: '',
    occurred_at: nowLocalDateTime(),
    follow_up_date: '',
    done: false,
  } as const;
  if (context.from === 'deal') {
    return {
      ...blank,
      contact_id: String(context.deal.main_contact_id ?? ''),
      deal_id: String(context.deal.id),
    };
  }
  if (context.from === 'contact')
    return { ...blank, contact_id: String(context.contactId), deal_id: '' };
  return { ...blank, contact_id: '', deal_id: '' };
}

function ActivityFormBody({ onOpenChange, context, activity }: Props) {
  const toast = useToast();
  const contacts = useContacts();
  const deals = useDeals();
  const add = useAddActivity();
  const edit = useEditActivity();

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    defaultValues: activity ? editDefaults(activity) : addDefaults(context),
  });

  const followUp = useWatch({ control, name: 'follow_up_date' });

  async function onSubmit(values: Values) {
    const body: ActivityInput = {
      type: values.type as ActivityType,
      contact_id: idOrNull(values.contact_id),
      deal_id: idOrNull(values.deal_id),
      description: values.description.trim(),
      occurred_at: values.occurred_at,
      follow_up_date: values.follow_up_date || null,
      done: values.follow_up_date ? values.done : false,
    };
    try {
      if (activity) await edit.mutateAsync({ id: activity.id, ...body });
      else await add.mutateAsync(body);
      toast({ message: activity ? 'Activity saved' : 'Activity logged' });
      onOpenChange(false);
    } catch (error) {
      const message = applyServerErrors(error, setError, FIELDS);
      if (message) toast({ message, tone: 'error' });
    }
  }

  if (!contacts.data || !deals.data) return <p className="secondary">Loading the form</p>;

  const people = [...contacts.data].sort((a, b) => a.name.localeCompare(b.name));
  const allDeals = [...deals.data].sort((a, b) => a.name.localeCompare(b.name));
  const dealChoices = context.from === 'contact' ? context.deals : allDeals;

  return (
    <form className={formClass} onSubmit={handleSubmit(onSubmit)} noValidate>
      <Field label="Type" htmlFor="activity-type" required error={errors.type?.message}>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <ToggleGroup.Root
              id="activity-type"
              type="single"
              className={styles.types}
              value={field.value}
              onValueChange={(value) => value && field.onChange(value)}
              aria-label="Type"
            >
              {TYPES.map(({ value, label, icon: Icon }) => (
                <ToggleGroup.Item key={value} value={value} className={styles.type}>
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
          )}
        />
      </Field>

      {context.from === 'contact' ? (
        <p className={styles.fixed}>
          Contact: <strong>{context.contactName}</strong>
        </p>
      ) : (
        <Field label="Contact" htmlFor="activity-contact" error={errors.contact_id?.message}>
          <select
            id="activity-contact"
            className={inputClass}
            aria-invalid={!!errors.contact_id}
            {...register('contact_id')}
          >
            <option value="">No contact</option>
            {people.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.organization_name ? `, ${c.organization_name}` : ''}
              </option>
            ))}
          </select>
        </Field>
      )}

      {context.from === 'deal' ? (
        <p className={styles.fixed}>
          Deal: <strong>{context.deal.name}</strong>
        </p>
      ) : (
        <Field label="Deal" htmlFor="activity-deal" error={errors.deal_id?.message}>
          <select id="activity-deal" className={inputClass} {...register('deal_id')}>
            <option value="">No deal</option>
            {dealChoices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}, {d.organization_name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field
        label="What happened"
        htmlFor="activity-description"
        required
        error={errors.description?.message}
      >
        <textarea
          id="activity-description"
          className={inputClass}
          aria-invalid={!!errors.description}
          {...register('description')}
        />
      </Field>

      <div className={rowClass}>
        <Field label="When" htmlFor="activity-when" required error={errors.occurred_at?.message}>
          <input
            id="activity-when"
            type="datetime-local"
            className={inputClass}
            aria-invalid={!!errors.occurred_at}
            {...register('occurred_at')}
          />
        </Field>
        <Field
          label="Follow up on"
          htmlFor="activity-follow-up"
          error={errors.follow_up_date?.message}
        >
          <input
            id="activity-follow-up"
            type="date"
            className={inputClass}
            aria-invalid={!!errors.follow_up_date}
            {...register('follow_up_date')}
          />
        </Field>
      </div>

      {followUp && (
        <label className={styles.done}>
          <input type="checkbox" {...register('done')} />
          Follow-up done
        </label>
      )}

      <FormActions onCancel={() => onOpenChange(false)} saving={isSubmitting} />
    </form>
  );
}
