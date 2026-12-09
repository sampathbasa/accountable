import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { ApiError } from '../api/client';

/** Text to the API's value: trimmed, and blank becomes null. */
export function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function idOrNull(value: string): number | null {
  return value === '' ? null : Number(value);
}

/**
 * Puts a failed save's errors under their fields. Returns the message to show when the
 * error isn't about a field the form has (a network failure, say).
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  rename: Record<string, string> = {},
): string | null {
  if (!(error instanceof ApiError)) return 'Something went wrong. Try again.';
  let placed = false;
  for (const [apiField, message] of Object.entries(error.errors)) {
    const field = rename[apiField] ?? apiField;
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: 'server', message });
      placed = true;
    }
  }
  return placed ? null : error.message;
}
