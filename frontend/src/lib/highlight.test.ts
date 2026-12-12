import { describe, expect, it } from 'vitest';

import { splitMatch } from './highlight';

describe('splitMatch', () => {
  it('finds the match at the start', () => {
    expect(splitMatch('Acme Corp', 'acme')).toEqual({ before: '', match: 'Acme', after: ' Corp' });
  });

  it('finds the match in the middle or at the end, in any case', () => {
    expect(splitMatch('Big Acme Corp', 'ACME')).toEqual({
      before: 'Big ',
      match: 'Acme',
      after: ' Corp',
    });
    expect(splitMatch('Big Acme', 'acme')?.after).toBe('');
  });

  it('matches accented letters in any case', () => {
    expect(splitMatch('Élodie Ångström', 'ÉLO')).toEqual({
      before: '',
      match: 'Élo',
      after: 'die Ångström',
    });
    expect(splitMatch('Ångström', 'ång')?.match).toBe('Ång');
  });

  it('ignores spaces around the search', () => {
    expect(splitMatch('Acme', '  cm ')?.match).toBe('cm');
  });

  it('returns null when nothing matches or the search is empty', () => {
    expect(splitMatch('Acme', 'zzz')).toBeNull();
    expect(splitMatch('Acme', '  ')).toBeNull();
  });

  it('skips highlighting when folding changes the length', () => {
    expect(splitMatch('İstanbul Ltd', 'ltd')).toBeNull();
  });
});
