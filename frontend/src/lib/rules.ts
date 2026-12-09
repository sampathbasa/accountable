// The same rules as backend/app/rules.py, checked against testdata/rule-cases.json.
// Dates are compared as `YYYY-MM-DD` strings, never as timestamps.
import { addDaysISO } from './dates';
import { isOpenStage, type Stage } from './stages';

export const BOARD_DAYS_BACK = 90;
export const BOARD_DAYS_AHEAD = 365;
export const UPCOMING_DAYS = 7;

export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function isLate(stage: Stage, closeDate: string | null, today: string): boolean {
  return isOpenStage(stage) && closeDate !== null && closeDate < today;
}

export function isOverdue(followUpDate: string | null, done: boolean, today: string): boolean {
  return followUpDate !== null && !done && followUpDate < today;
}

export function isUpcoming(followUpDate: string | null, done: boolean, today: string): boolean {
  if (followUpDate === null || done) return false;
  return today <= followUpDate && followUpDate <= addDaysISO(today, UPCOMING_DAYS);
}

export function boardCutoff(today: string): string {
  return addDaysISO(today, -BOARD_DAYS_BACK);
}

export function onBoard(stage: Stage, closeDate: string | null, today: string): boolean {
  if (isOpenStage(stage)) return true;
  if (closeDate === null) return false;
  return boardCutoff(today) <= closeDate && closeDate <= addDaysISO(today, BOARD_DAYS_AHEAD);
}
