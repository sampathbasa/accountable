/** The initials on the user button (docs/specs/accounts.md R14.10), from the email's local part. */
export function initialsOf(email: string): string {
  const local = email.split('@')[0] ?? '';
  const pieces = local.split(/[._+-]/).filter(Boolean);
  const letters = pieces.length > 1 ? pieces[0][0] + pieces[1][0] : (pieces[0] ?? '').slice(0, 2);
  return letters.toUpperCase();
}
