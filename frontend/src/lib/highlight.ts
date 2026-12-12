export interface Split {
  before: string;
  match: string;
  after: string;
}

/**
 * Splits a name around the first place the search occurs, ignoring case. The backend folds
 * case with Python's casefold; toLowerCase agrees with it except for a few letters such as
 * ß. When folding changes the length of the name, its positions no longer line up with the
 * original, so nothing is highlighted.
 */
export function splitMatch(name: string, search: string): Split | null {
  const needle = search.trim().toLowerCase();
  const folded = name.toLowerCase();
  if (!needle || folded.length !== name.length) return null;
  const start = folded.indexOf(needle);
  if (start < 0) return null;
  const end = start + needle.length;
  return { before: name.slice(0, start), match: name.slice(start, end), after: name.slice(end) };
}
