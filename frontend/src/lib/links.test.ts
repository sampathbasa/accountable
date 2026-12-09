import { describe, expect, it } from 'vitest';

import { websiteHref } from './links';

describe('websiteHref', () => {
  it('adds https when there is no scheme', () => {
    expect(websiteHref('example.com')).toBe('https://example.com');
    expect(websiteHref('example.com:8080/a')).toBe('https://example.com:8080/a');
  });
  it('keeps http and https links', () => {
    expect(websiteHref('http://example.com')).toBe('http://example.com');
    expect(websiteHref('HTTPS://example.com')).toBe('HTTPS://example.com');
  });
  it('links nowhere for other schemes', () => {
    expect(websiteHref('javascript://%0aalert(1)')).toBe('#');
    expect(websiteHref('javascript:alert(1)')).toBe('#');
    expect(websiteHref('data:text/html,x')).toBe('#');
  });
});
