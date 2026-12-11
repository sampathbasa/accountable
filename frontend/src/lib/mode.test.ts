import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { applyMode, currentMode, MODE_KEY, readMode, saveMode } from './mode';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  applyMode('light');
});

describe('readMode', () => {
  it('is light when nothing is stored', () => {
    expect(readMode()).toBe('light');
  });

  it('reads a stored dark or light', () => {
    localStorage.setItem('accountable-mode', 'dark');
    expect(readMode()).toBe('dark');
    localStorage.setItem('accountable-mode', 'light');
    expect(readMode()).toBe('light');
  });

  it('is light for an unknown value', () => {
    for (const value of ['blue', '', 'DARK']) {
      localStorage.setItem('accountable-mode', value);
      expect(readMode()).toBe('light');
    }
  });

  it('is light when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readMode()).toBe('light');
  });
});

describe('saveMode', () => {
  it('stores the mode under accountable-mode', () => {
    saveMode('dark');
    expect(localStorage.getItem('accountable-mode')).toBe('dark');
    saveMode('light');
    expect(localStorage.getItem('accountable-mode')).toBe('light');
  });

  it("doesn't throw when localStorage throws", () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => saveMode('dark')).not.toThrow();
  });
});

describe('applyMode', () => {
  it('sets data-mode="dark" on <html> for dark, and removes it for light', () => {
    applyMode('dark');
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    expect(currentMode()).toBe('dark');
    applyMode('light');
    expect(document.documentElement).not.toHaveAttribute('data-mode');
    expect(currentMode()).toBe('light');
  });

  it("sets the browser's color scheme for its own controls", () => {
    applyMode('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    applyMode('light');
    expect(document.documentElement.style.colorScheme).toBe('');
  });
});

describe("index.html's inline script", () => {
  const html = readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

  it('comes before the app and uses the same key and value as mode.ts', () => {
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('src="/src/main.tsx"'));
    expect(script).toContain(`'${MODE_KEY}'`);
    expect(script).toContain(`=== 'dark'`);
  });

  it('opens a stored dark mode, and leaves light mode for anything else', () => {
    const run = new Function(script);
    localStorage.setItem(MODE_KEY, 'dark');
    run();
    expect(currentMode()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    applyMode('light');
    localStorage.setItem(MODE_KEY, 'blue');
    run();
    expect(currentMode()).toBe('light');
  });

  it('leaves light mode when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => new Function(script)()).not.toThrow();
    expect(currentMode()).toBe('light');
  });
});
