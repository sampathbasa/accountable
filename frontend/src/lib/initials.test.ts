import { describe, expect, it } from 'vitest';

import { initialsOf } from './initials';

describe('initialsOf', () => {
  it('takes the first two letters of a plain name', () => {
    expect(initialsOf('sam@acme.com')).toBe('SA');
  });

  it('takes the first letters of the first two pieces when there is a separator', () => {
    for (const email of ['sam.lee@acme.com', 'sam_lee@acme.com', 'sam-lee@acme.com']) {
      expect(initialsOf(email)).toBe('SL');
    }
    expect(initialsOf('sam+work@acme.com')).toBe('SW');
  });

  it('uses only the first two pieces', () => {
    expect(initialsOf('a.b.c@acme.com')).toBe('AB');
  });

  it('gives one initial for a one-letter name', () => {
    expect(initialsOf('s@acme.com')).toBe('S');
  });

  it('ignores a leading or trailing separator', () => {
    expect(initialsOf('.sam.@acme.com')).toBe('SA');
  });
});
