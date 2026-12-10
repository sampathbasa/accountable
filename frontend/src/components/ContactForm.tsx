import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useAddContact, useEditContact, type ContactInput } from '../api/contacts';
import { useOrganizations } from '../api/organizations';
import type { Contact, ContactRow, ContactStatus } from '../api/types';
import { STATUS_LABELS } from './Badge';
import { Dialog } from './Dialog';
import { Field, formClass, inputClass, rowClass } from './Field';
import { FormActions } from './FormActions';
import { applyServerErrors, idOrNull, textOrNull } from './formUtils';
import { useToast } from './Toaster';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_MESSAGE = 'Enter an email address like name@company.com';

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for the contact')
    .max(200, 'Enter a name for the contact'),
  email: z
    .string()
    .trim()
    .max(200, EMAIL_MESSAGE)
    .refine((v) => v === '' || EMAIL.test(v), EMAIL_MESSAGE),
  phone: z.string().trim().max(50, 'Keep the phone number to 50 characters'),
  job_title: z.string().trim().max(200, 'Keep the job title to 200 characters'),
  organization_id: z.string(),
  status: z.enum(['lead', 'qualified', 'customer'], { error: 'Choose a status' }),
});

type Values = z.input<typeof contactSchema>;
const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  /** Filled in when adding from an organization's page. */
  organizationId?: number;
  onSaved?: (contact: ContactRow) => void;
}

export function ContactForm(props: Props) {
  const { open, onOpenChange, contact } = props;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? `Edit ${contact.name}` : 'Add contact'}
      description={contact ? 'Change the details and save.' : 'A person you talk to.'}
    >
      {open && <ContactFormBody {...props} />}
    </Dialog>
  );
}

function contactDefaults(contact: Contact | undefined, organizationId: number | undefined): Values {
  return {
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: String(contact?.organization_id ?? organizationId ?? ''),
    status: contact?.status ?? 'lead',
  };
}

function ContactFormBody({ onOpenChange, contact, organizationId, onSaved }: Props) {
  const toast = useToast();
  const organizations = useOrganizations();
  const add = useAddContact();
  const edit = useEditContact();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, organizationId),
  });

  async function onSubmit(values: Values) {
    const body: ContactInput = {
      name: values.name.trim(),
      email: textOrNull(values.email),
      phone: textOrNull(values.phone),
      job_title: textOrNull(values.job_title),
      organization_id: idOrNull(values.organization_id),
      status: values.status as ContactStatus,
    };
    try {
      const saved = contact
        ? await edit.mutateAsync({ id: contact.id, ...body })
        : await add.mutateAsync(body);
      toast({ message: contact ? 'Contact saved' : 'Contact added' });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      const message = applyServerErrors(error, setError, FIELDS);
      if (message) toast({ message, tone: 'error' });
    }
  }

  if (!organizations.data) return <p className="secondary">Loading the form</p>;

  const sorted = [...organizations.data].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <form className={formClass} onSubmit={handleSubmit(onSubmit)} noValidate>
      <Field label="Name" htmlFor="contact-name" required error={errors.name?.message}>
        <input
          id="contact-name"
          className={inputClass}
          aria-invalid={!!errors.name}
          {...register('name')}
        />
      </Field>
      <Field
        label="Organization"
        htmlFor="contact-organization"
        error={errors.organization_id?.message}
      >
        <select id="contact-organization" className={inputClass} {...register('organization_id')}>
          <option value="">No organization</option>
          {sorted.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Job title" htmlFor="contact-job" error={errors.job_title?.message}>
        <input
          id="contact-job"
          className={inputClass}
          aria-invalid={!!errors.job_title}
          {...register('job_title')}
        />
      </Field>
      <div className={rowClass}>
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input
            id="contact-email"
            type="email"
            className={inputClass}
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <input
            id="contact-phone"
            type="tel"
            className={inputClass}
            aria-invalid={!!errors.phone}
            {...register('phone')}
          />
        </Field>
      </div>
      <Field label="Status" htmlFor="contact-status" required error={errors.status?.message}>
        <select id="contact-status" className={inputClass} {...register('status')}>
          {(Object.keys(STATUS_LABELS) as ContactStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      <FormActions onCancel={() => onOpenChange(false)} saving={isSubmitting} />
    </form>
  );
}
