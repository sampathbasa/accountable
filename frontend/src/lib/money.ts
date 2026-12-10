// Money is whole cents everywhere. Only forms show dollars and cents (plan 2.5.3).

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function wholeDollars(cents: number): number {
  return Math.round(cents / 100);
}

/** `US$12,500`, for tables and figures. */
export function formatMoney(cents: number): string {
  return `US$${grouped.format(wholeDollars(cents))}`;
}

function oneDecimal(n: number): string {
  const text = (Math.round(n * 10) / 10).toFixed(1);
  return text.endsWith('.0') ? text.slice(0, -2) : text;
}

/** `US$12.5k`, `US$1.2M`, or in full under US$1,000. For charts, cards, the ribbon and column headers. */
export function formatMoneyShort(cents: number): string {
  const dollars = wholeDollars(cents);
  const size = Math.abs(dollars);
  if (size < 1000) return `US$${dollars}`;
  const thousands = Math.round((dollars / 1000) * 10) / 10;
  if (Math.abs(thousands) < 1000) return `US$${oneDecimal(thousands)}k`;
  return `US$${oneDecimal(dollars / 1_000_000)}M`;
}

const DOLLARS = /^(\d+)(?:\.(\d{1,2}))?$/;

/** Dollars typed in a form (`12,500` or `12500.50`) to cents, as text, with no floating point. */
export function parseDollars(text: string): number | null {
  const cleaned = text
    .trim()
    .replace(/^US\$|^\$/i, '')
    .replace(/[,\s]/g, '');
  const match = DOLLARS.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Cents back to the form's text: `12,500.00`. */
export function centsToDollarsText(cents: number): string {
  const whole = Math.trunc(cents / 100);
  const rest = String(Math.abs(cents % 100)).padStart(2, '0');
  return `${grouped.format(whole)}.${rest}`;
}

export function formatPercent(n: number): string {
  return `${n}%`;
}
