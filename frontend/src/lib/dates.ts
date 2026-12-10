// Dates are `YYYY-MM-DD` and date-times local `YYYY-MM-DDTHH:MM:SS`. They're only ever
// parsed with parseISO, which reads them as local time. Never `new Date('2026-12-09')`,
// which is UTC and lands on the wrong day west of UTC.
import { addDays, differenceInCalendarDays, format, isValid, parseISO, startOfDay } from 'date-fns';

export function today(): Date {
  return startOfDay(new Date());
}

export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return toISODate(today());
}

export function nowLocalDateTime(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm");
}

export function addDaysISO(iso: string, days: number): string {
  return toISODate(addDays(parseISO(iso), days));
}

export function isISODate(text: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    isValid(parseISO(text)) &&
    toISODate(parseISO(text)) === text
  );
}

/** `9 Dec 2026` */
export function formatDate(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy');
}

/** `8 Dec` */
export function formatDayMonth(iso: string): string {
  return format(parseISO(iso), 'd MMM');
}

/** `14:30` */
export function formatTime(iso: string): string {
  return format(parseISO(iso), 'HH:mm');
}

/** `Today 14:30`, `Yesterday 16:10`, or `7 Dec 2026 10:05`. */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const when = parseISO(iso);
  const days = differenceInCalendarDays(startOfDay(now), startOfDay(when));
  const time = format(when, 'HH:mm');
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  return `${format(when, 'd MMM yyyy')} ${time}`;
}

/** `Wednesday 9 December 2026` */
export function formatFullDate(iso: string): string {
  return format(parseISO(iso), 'EEEE d MMMM yyyy');
}

/** `Jan` for a `2026-01` month key. */
export function formatMonth(monthKey: string): string {
  return format(parseISO(`${monthKey}-01`), 'MMM');
}
