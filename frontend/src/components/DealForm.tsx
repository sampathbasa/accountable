import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { useContacts } from '../api/contacts';
import { useAddDeal, useEditDeal, type DealInput } from '../api/deals';
import { useOrganizations } from '../api/organizations';
import type { Deal, DealSaved } from '../api/types';
import { isISODate } from '../lib/dates';
import { centsToDollarsText, parseDollars } from '../lib/money';
import { STAGE_LABELS, STAGES, USUAL_PROBABILITY, isStage, type Stage } from '../lib/stages';
import { Dialog } from './Dialog';
import { Field, formClass, inputClass, rowClass } from './Field';
import { FormActions } from './FormActions';
import { applyServerErrors, idOrNull } from './formUtils';
import { useToast } from './Toaster';
import { useCustomerOffer } from './useCustomerOffer';

const MAX_CENTS = 100_000_000_000;
const VALUE_MESSAGE = "Enter the deal's value in US dollars";
const DATE_MESSAGE = 'Enter a date like 9 Dec 2026';

export const dealSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name for the deal').max(200, 'Enter a name for the deal'),
  organization_id: z.string().min(1, 'Choose the organization for this deal'),
  main_contact_id: z.string(),
  stage: z.string().refine(isStage, 'Choose a stage'),
  value: z
    .string()
    .refine((v) => parseDollars(v) !== null, VALUE_MESSAGE)
    .refine((v) => (parseDollars(v) ?? 0) <= MAX_CENTS, 'Keep the value to US$1,000,000,000'),
  probability: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, 'Enter a probability from 0 to 100'),
  close_date: z.string().refine((v) => v === '' || isISODate(v), DATE_MESSAGE),
});

type Values = z.input<typeof dealSchema>;
const FIELDS = [
  'name',
  'organization_id',
  'main_contact_id',
  'stage',
  'value',
  'probability',
  'close_date',
] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  /** Filled in when adding from an organization's page. */
  organizationId?: number;
  /** Filled in when adding from a pipeline column. */
  stage?: Stage;
  onSaved?: (deal: DealSaved) => void;
}

export function DealForm(props: Props) {
  const { open, onOpenChange, deal } = props;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? `Edit ${deal.name}` : 'Add deal'}
      description={deal ? 'Change the details and save.' : 'A piece of business you hope to win.'}
    >
      {open && <DealFormBody {...props} />}
    </Dialog>
  );
}

function editDefaults(deal: Deal): Values {
  return {
    name: deal.name,
    organization_id: String(deal.organization_id),
    main_contact_id: String(deal.main_contact_id ?? ''),
    stage: deal.stage,
    value: centsToDollarsText(deal.value_cents),
    probability: String(deal.probability),
    close_date: deal.close_date ?? '',
  };
}

function addDefaults(organizationId: number | undefined, stage: Stage = 'new'): Values {
  return {
    name: '',
    organization_id: String(organizationId ?? ''),
    main_contact_id: '',
    stage,
    value: '',
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: '',
  };
}

function DealFormBody({ onOpenChange, deal, organizationId, stage, onSaved }: Props) {
  const toast = useToast();
  const offer = useCustomerOffer();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const add = useAddDeal();
  const edit = useEditDeal();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: deal ? editDefaults(deal) : addDefaults(organizationId, stage),
  });

  const chosenOrg = useWatch({ control, name: 'organization_id' });
  const stageField = register('stage');
  const valueField = register('value');

  async function onSubmit(values: Values) {
    const body: DealInput = {
      name: values.name.trim(),
      organization_id: Number(values.organization_id),
      main_contact_id: idOrNull(values.main_contact_id),
      stage: values.stage as Stage,
      value_cents: parseDollars(values.value)!,
      probability: Number(values.probability),
      close_date: values.close_date || null,
    };
    try {
      let saved: DealSaved;
      if (deal) {
        saved = await edit.mutateAsync({ id: deal.id, ...body });
      } else {
        saved = await add.mutateAsync(body);
      }
      toast({ message: deal ? 'Deal saved' : 'Deal added' });
      onOpenChange(false);
      offer(saved);
      onSaved?.(saved);
    } catch (error) {
      const message = applyServerErrors(error, setError, FIELDS, { value_cents: 'value' });
      if (message) toast({ message, tone: 'error' });
    }
  }

  if (!organizations.data || !contacts.data) return <p className="secondary">Loading the form</p>;

  const orgs = [...organizations.data].sort((a, b) => a.name.localeCompare(b.name));
  const people = [...contacts.data].sort((a, b) => a.name.localeCompare(b.name));
  const orgId = Number(chosenOrg);
  const own = people.filter((c) => c.organization_id === orgId);
  const others = people.filter((c) => c.organization_id !== orgId);
  const orgName = orgs.find((o) => o.id === orgId)?.name;

  return (
    <form className={formClass} onSubmit={handleSubmit(onSubmit)} noValidate>
      <Field label="Name" htmlFor="deal-name" required error={errors.name?.message}>
        <input
          id="deal-name"
          className={inputClass}
          aria-invalid={!!errors.name}
          {...register('name')}
        />
      </Field>
      <Field
        label="Organization"
        htmlFor="deal-organization"
        required
        error={errors.organization_id?.message}
      >
        <select
          id="deal-organization"
          className={inputClass}
          aria-invalid={!!errors.organization_id}
          {...register('organization_id')}
        >
          <option value="">Choose an organization</option>
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Main contact" htmlFor="deal-contact" error={errors.main_contact_id?.message}>
        <select id="deal-contact" className={inputClass} {...register('main_contact_id')}>
          <option value="">No main contact</option>
          {own.length > 0 && (
            <optgroup label={orgName ?? 'This organization'}>
              {own.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Other contacts">
            {others.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.organization_name ? `, ${c.organization_name}` : ''}
              </option>
            ))}
          </optgroup>
        </select>
      </Field>
      <div className={rowClass}>
        <Field label="Stage" htmlFor="deal-stage" required error={errors.stage?.message}>
          <select
            id="deal-stage"
            className={inputClass}
            {...stageField}
            onChange={(e) => {
              void stageField.onChange(e);
              if (isStage(e.target.value))
                setValue('probability', String(USUAL_PROBABILITY[e.target.value]));
            }}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Probability (%)"
          htmlFor="deal-probability"
          required
          error={errors.probability?.message}
        >
          <input
            id="deal-probability"
            inputMode="numeric"
            className={inputClass}
            aria-invalid={!!errors.probability}
            {...register('probability')}
          />
        </Field>
      </div>
      <div className={rowClass}>
        <Field label="Value (US$)" htmlFor="deal-value" required error={errors.value?.message}>
          <input
            id="deal-value"
            inputMode="decimal"
            className={inputClass}
            placeholder="12,500"
            aria-invalid={!!errors.value}
            {...valueField}
            onBlur={(e) => {
              void valueField.onBlur(e);
              const cents = parseDollars(e.target.value);
              if (cents !== null) setValue('value', centsToDollarsText(cents));
            }}
          />
        </Field>
        <Field label="Close date" htmlFor="deal-close" error={errors.close_date?.message}>
          <input
            id="deal-close"
            type="date"
            className={inputClass}
            aria-invalid={!!errors.close_date}
            {...register('close_date')}
          />
        </Field>
      </div>
      <FormActions onCancel={() => onOpenChange(false)} saving={isSubmitting} />
    </form>
  );
}
