import { afterEach, describe, expect, it } from 'vitest';

import {
  addDaysISO,
  formatDate,
  formatDayMonth,
  formatFullDate,
  formatTime,
  formatWhen,
  isISODate,
  toISODate,
} from './dates';
import { isLate } from './rules';

const ORIGINAL_TZ = process.env.TZ;

afterEach(() => {
  process.env.TZ = ORIGINAL_TZ;
});

describe('formats', () => {
  it('formats dates and times', () => {
    expect(formatDate('2026-12-09')).toBe('9 Dec 2026');
    expect(formatDayMonth('2026-12-08')).toBe('8 Dec');
    expect(formatTime('2026-12-09T14:30:00')).toBe('14:30');
    expect(formatFullDate('2026-12-09')).toBe('Wednesday 9 December 2026');
  });

  it('says Today and Yesterday', () => {
    const now = new Date(2026, 11, 9, 15, 0);
    expect(formatWhen('2026-12-09T14:30:00', now)).toBe('Today 14:30');
    expect(formatWhen('2026-12-08T16:10:00', now)).toBe('Yesterday 16:10');
    expect(formatWhen('2026-12-07T10:05:00', now)).toBe('7 Dec 2026 10:05');
  });

  it('checks date text', () => {
    expect(isISODate('2026-12-09')).toBe(true);
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('9 Dec 2026')).toBe(false);
  });
});

describe.each(['America/Los_Angeles', 'Asia/Tokyo'])('in %s', (zone) => {
  it('keeps a date-only string on its day', () => {
    process.env.TZ = zone;
    expect(formatDate('2026-12-09')).toBe('9 Dec 2026');
    expect(formatFullDate('2026-01-01')).toBe('Thursday 1 January 2026');
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(toISODate(new Date(2026, 11, 9))).toBe('2026-12-09');
    expect(isLate('proposal', '2026-12-09', '2026-12-09')).toBe(false);
    expect(new Date(2026, 11, 9).getTimezoneOffset()).not.toBe(0); // the zone really changed
  });
});
