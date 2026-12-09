/** A website as typed, shown as a link with https:// added if it has no scheme. */
export function websiteHref(website: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(website) ? website : `https://${website}`;
}
