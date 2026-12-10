import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import {
  useAddOrganization,
  useEditOrganization,
  useIndustries,
  type OrganizationInput,
} from '../api/organizations';
import type { Organization } from '../api/types';
import { Dialog } from './Dialog';
import { Field, formClass, inputClass } from './Field';
import { FormActions } from './FormActions';
import { applyServerErrors, textOrNull } from './formUtils';
import { useToast } from './Toaster';

export const organizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for the organization')
    .max(200, 'Keep the name to 200 characters'),
  website: z.string().trim().max(200, 'Keep the website to 200 characters'),
  industry: z.string().trim().max(100, 'Keep the industry to 100 characters'),
  notes: z.string().trim().max(5000, 'Keep the notes to 5,000 characters'),
});

type Values = z.input<typeof organizationSchema>;
const FIELDS = ['name', 'website', 'industry', 'notes'] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm(props: Props) {
  const { open, onOpenChange, organization } = props;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? `Edit ${organization.name}` : 'Add organization'}
      description={organization ? 'Change the details and save.' : 'A company you sell to.'}
    >
      {open && <OrganizationFormBody {...props} />}
    </Dialog>
  );
}

function OrganizationFormBody({ onOpenChange, organization, onSaved }: Props) {
  const toast = useToast();
  const industries = useIndustries();
  const add = useAddOrganization();
  const edit = useEditOrganization();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  });

  async function onSubmit(values: Values) {
    const body: OrganizationInput = {
      name: values.name.trim(),
      website: textOrNull(values.website),
      industry: textOrNull(values.industry),
      notes: textOrNull(values.notes),
    };
    try {
      const saved = organization
        ? await edit.mutateAsync({ id: organization.id, ...body })
        : await add.mutateAsync(body);
      toast({ message: organization ? 'Organization saved' : 'Organization added' });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      const message = applyServerErrors(error, setError, FIELDS);
      if (message) toast({ message, tone: 'error' });
    }
  }

  const describedBy = (field: keyof Values) => (errors[field] ? `org-${field}-error` : undefined);

  return (
    <form className={formClass} onSubmit={handleSubmit(onSubmit)} noValidate>
      <Field label="Name" htmlFor="org-name" required error={errors.name?.message}>
        <input
          id="org-name"
          className={inputClass}
          aria-invalid={!!errors.name}
          aria-describedby={describedBy('name')}
          {...register('name')}
        />
      </Field>
      <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
        <input
          id="org-website"
          className={inputClass}
          placeholder="company.com"
          aria-invalid={!!errors.website}
          {...register('website')}
        />
      </Field>
      <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
        <input
          id="org-industry"
          className={inputClass}
          list="industry-options"
          aria-invalid={!!errors.industry}
          {...register('industry')}
        />
        <datalist id="industry-options">
          {(industries.data ?? []).map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </Field>
      <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
        <textarea
          id="org-notes"
          className={inputClass}
          aria-invalid={!!errors.notes}
          {...register('notes')}
        />
      </Field>
      <FormActions onCancel={() => onOpenChange(false)} saving={isSubmitting} />
    </form>
  );
}
