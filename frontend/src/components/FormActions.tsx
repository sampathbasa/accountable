import { Button } from './Button';
import dialogStyles from './Dialog.module.css';

export function FormActions({
  onCancel,
  saving,
  label = 'Save',
}: {
  onCancel: () => void;
  saving: boolean;
  label?: string;
}) {
  return (
    <div className={dialogStyles.actions}>
      <Button onClick={onCancel}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={saving}>
        {label}
      </Button>
    </div>
  );
}
