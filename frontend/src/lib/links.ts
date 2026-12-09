/**
 * A website as typed, shown as a link with https:// added if it has no scheme.
 * Any other scheme (javascript:, data:, ...) isn't a website, so it links nowhere.
 */
export function websiteHref(website: string): string {
  const text = website.trim();
  if (/^https?:\/\//i.test(text)) return text;
  // "example.com:8080" is a host and port; "javascript:..." is another scheme.
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text)) return '#';
  return `https://${text}`;
}
