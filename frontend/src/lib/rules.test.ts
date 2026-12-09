import { describe, expect, it } from 'vitest';

import cases from '../../../testdata/rule-cases.json';
import { expectedCents, isLate, isOverdue, isUpcoming, onBoard } from './rules';
import type { Stage } from './stages';

const { today } = cases;

describe('shared rule cases', () => {
  it.each(cases.late)('late: $stage closing $close_date is $expected', (c) => {
    expect(isLate(c.stage as Stage, c.close_date, today)).toBe(c.expected);
  });

  it.each(cases.overdue)('overdue: $follow_up_date done=$done is $expected', (c) => {
    expect(isOverdue(c.follow_up_date, c.done, today)).toBe(c.expected);
  });

  it.each(cases.upcoming)('upcoming: $follow_up_date done=$done is $expected', (c) => {
    expect(isUpcoming(c.follow_up_date, c.done, today)).toBe(c.expected);
  });

  it.each(cases.expected_cents)('expected: $value_cents at $probability% is $expected', (c) => {
    expect(expectedCents(c.value_cents, c.probability)).toBe(c.expected);
  });
});

describe('board window', () => {
  it('shows won and lost from today - 90 to today + 365', () => {
    expect(onBoard('won', '2026-09-10', today)).toBe(true);
    expect(onBoard('won', '2026-09-09', today)).toBe(false);
    expect(onBoard('lost', null, today)).toBe(false);
    expect(onBoard('new', null, today)).toBe(true);
  });
});
