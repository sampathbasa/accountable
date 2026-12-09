import { describe, expect, it } from 'vitest';

import { centsToDollarsText, formatMoney, formatMoneyShort, parseDollars } from './money';

describe('formatMoney', () => {
  it('shows whole dollars with the currency', () => {
    expect(formatMoney(1_250_000)).toBe('US$12,500');
    expect(formatMoney(94_300_000)).toBe('US$943,000');
    expect(formatMoney(0)).toBe('US$0');
  });
});

describe('formatMoneyShort', () => {
  it.each([
    [1_250_000, 'US$12.5k'],
    [1_200_000, 'US$12k'],
    [1_480_000, 'US$14.8k'],
    [120_000_000, 'US$1.2M'],
    [100_000_000, 'US$1M'],
    [95_000, 'US$950'],
    [99_900, 'US$999'],
    [100_000, 'US$1k'],
    [99_995_000, 'US$1M'],
    [0, 'US$0'],
  ])('%i cents is %s', (cents, text) => {
    expect(formatMoneyShort(cents)).toBe(text);
  });
});

describe('parseDollars', () => {
  it.each([
    ['12,500', 1_250_000],
    ['12500.50', 1_250_050],
    ['0.1', 10],
    ['0.2', 20],
    ['0.30', 30],
    ['1000000000', 100_000_000_000],
    [' US$1,234.05 ', 123_405],
    ['$7', 700],
    ['0', 0],
  ])('%s is %i cents', (text, cents) => {
    expect(parseDollars(text)).toBe(cents);
  });

  it('adds cents with no floating point error', () => {
    expect(parseDollars('0.1')! + parseDollars('0.2')!).toBe(parseDollars('0.3'));
    expect(parseDollars('19.99')).toBe(1999);
    expect(parseDollars('1.005')).toBeNull();
  });

  it.each(['', 'abc', '12.', '-5', '1.2.3', '12.345'])('refuses %j', (text) => {
    expect(parseDollars(text)).toBeNull();
  });
});

describe('centsToDollarsText', () => {
  it('round-trips', () => {
    expect(centsToDollarsText(1_250_050)).toBe('12,500.50');
    expect(centsToDollarsText(7)).toBe('0.07');
    expect(parseDollars(centsToDollarsText(123_456_789))).toBe(123_456_789);
  });
});
