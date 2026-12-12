// Dates are `YYYY-MM-DD` and date-times local `YYYY-MM-DDTHH:MM:SS`. They're only ever
// parsed with parseISO, which reads them as local time. Never `new Date('2026-12-09')`,
// which is UTC and lands on the wrong day west of UTC.
import { addDays, differenceInCalendarDays, format, isValid, parseISO, startOfDay } from 'date-fns';

// "Today" is the team's today, not the browser's, so people in other zones see the same late
// badges and dates as the backend. Stored date-times are already team wall times, so formatting
// them needs no zone. Until main.tsx sets the zone, the browser's own is used.
let clock = makeClock(undefined);

function makeClock(zone: string | undefined) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  });
}

export function setTeamZone(zone: string): void {
  clock = makeClock(zone);
}

/** The team's wall clock at this moment, as a local Date, so date-fns can format it. */
function teamWallTime(moment: Date): Date {
  const parts = new Map(clock.formatToParts(moment).map((p) => [p.type, Number(p.value)]));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? 0;
  return new Date(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
}

export function today(): Date {
  return startOfDay(teamWallTime(new Date()));
}

export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return toISODate(today());
}

export function nowLocalDateTime(): string {
  return format(teamWallTime(new Date()), "yyyy-MM-dd'T'HH:mm");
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
  const days = differenceInCalendarDays(startOfDay(teamWallTime(now)), startOfDay(when));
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
