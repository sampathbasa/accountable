import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyMode,
  chooseTheme,
  followDevice,
  MODE_KEY,
  readChoice,
  resolveMode,
  saveChoice,
  startTheme,
} from './mode';

type Listener = () => void;

/** A stand-in for the device setting, which the test can flip. */
function stubDevice(initiallyDark: boolean) {
  const listeners = new Set<Listener>();
  const query = {
    matches: initiallyDark,
    addEventListener: vi.fn((_: string, listener: Listener) => listeners.add(listener)),
    removeEventListener: vi.fn((_: string, listener: Listener) => listeners.delete(listener)),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    query,
    listeners,
    set(dark: boolean) {
      query.matches = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

function isDark() {
  return document.documentElement.dataset.mode === 'dark';
}

afterEach(() => {
  followDevice('light');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  applyMode('light');
});

describe('readChoice', () => {
  it('is light when nothing is stored', () => {
    expect(readChoice()).toBe('light');
  });

  it('reads light, dark and system', () => {
    for (const value of ['light', 'dark', 'system']) {
      localStorage.setItem(MODE_KEY, value);
      expect(readChoice()).toBe(value);
    }
  });

  it('is light for an unknown value', () => {
    for (const value of ['blue', '', 'DARK']) {
      localStorage.setItem(MODE_KEY, value);
      expect(readChoice()).toBe('light');
    }
  });

  it('is light when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readChoice()).toBe('light');
  });
});

describe('saveChoice', () => {
  it('stores the choice under accountable-mode', () => {
    saveChoice('system');
    expect(localStorage.getItem(MODE_KEY)).toBe('system');
  });

  it("doesn't throw when localStorage throws", () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => saveChoice('dark')).not.toThrow();
  });
});

describe('resolveMode', () => {
  it('keeps light and dark, and takes the device for system', () => {
    expect(resolveMode('light', true)).toBe('light');
    expect(resolveMode('dark', false)).toBe('dark');
    expect(resolveMode('system', true)).toBe('dark');
    expect(resolveMode('system', false)).toBe('light');
  });
});

describe('applyMode', () => {
  it('sets data-mode="dark" and the color scheme for dark, and removes both for light', () => {
    applyMode('dark');
    expect(isDark()).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    applyMode('light');
    expect(document.documentElement).not.toHaveAttribute('data-mode');
    expect(document.documentElement.style.colorScheme).toBe('');
  });
});

describe('followDevice', () => {
  it('follows the device while the choice is system', () => {
    const device = stubDevice(false);
    followDevice('system');
    device.set(true);
    expect(isDark()).toBe(true);
    device.set(false);
    expect(isDark()).toBe(false);
  });

  it('stops listening when the choice is no longer system', () => {
    const device = stubDevice(false);
    followDevice('system');
    followDevice('dark');
    expect(device.listeners.size).toBe(0);
  });

  it('listens once however often it is called', () => {
    const device = stubDevice(false);
    followDevice('system');
    followDevice('system');
    expect(device.listeners.size).toBe(1);
  });

  it("doesn't throw without matchMedia", () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(() => followDevice('system')).not.toThrow();
  });
});

describe('the color-scheme meta tag', () => {
  it('names the explicit choice, so phone browsers do not force-darken Light', () => {
    const meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.append(meta);
    try {
      chooseTheme('light');
      expect(meta.content).toBe('light');
      chooseTheme('dark');
      expect(meta.content).toBe('dark');
      chooseTheme('system');
      expect(meta.content).toBe('light dark');
    } finally {
      meta.remove();
    }
  });
});

describe('chooseTheme', () => {
  it('applies and saves the choice', () => {
    chooseTheme('dark');
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
  });

  it('applies the device setting for system, then follows it', () => {
    const device = stubDevice(true);
    chooseTheme('system');
    expect(isDark()).toBe(true);
    device.set(false);
    expect(isDark()).toBe(false);
    chooseTheme('light');
    device.set(true);
    expect(isDark()).toBe(false);
  });
});

describe('startTheme', () => {
  it('follows the device when system was saved', () => {
    const device = stubDevice(false);
    localStorage.setItem(MODE_KEY, 'system');
    startTheme();
    device.set(true);
    expect(isDark()).toBe(true);
  });

  it("doesn't follow the device for a saved light", () => {
    const device = stubDevice(false);
    localStorage.setItem(MODE_KEY, 'light');
    startTheme();
    expect(device.listeners.size).toBe(0);
  });
});

describe("index.html's inline script", () => {
  const html = readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  const run = () => new Function(script)();

  function opensIn(stored: string, deviceDark: boolean) {
    applyMode('light');
    localStorage.setItem(MODE_KEY, stored);
    stubDevice(deviceDark);
    run();
    return isDark() ? 'dark' : 'light';
  }

  it('comes before the app and uses the same key as mode.ts', () => {
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('src="/src/main.tsx"'));
    expect(script).toContain(`'${MODE_KEY}'`);
  });

  it('opens a stored dark in dark mode and a stored light in light mode', () => {
    expect(opensIn('dark', false)).toBe('dark');
    expect(opensIn('light', true)).toBe('light');
  });

  it("opens system in the device's mode", () => {
    expect(opensIn('system', true)).toBe('dark');
    expect(opensIn('system', false)).toBe('light');
  });

  it('opens an unknown value in light mode', () => {
    expect(opensIn('blue', true)).toBe('light');
  });

  it('sets the color scheme for dark', () => {
    opensIn('dark', false);
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('stays light when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(run).not.toThrow();
    expect(isDark()).toBe(false);
  });
});
