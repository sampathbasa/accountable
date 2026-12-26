// The theme choice, kept in this browser's localStorage (docs/specs/dark-mode.md R13.2).
// index.html's inline script repeats the key and the resolution of the choice, so the first
// paint is already in the right mode.

export type Mode = 'light' | 'dark';
export type ThemeChoice = Mode | 'system';

export const MODE_KEY = 'accountable-mode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** The saved choice. Light when it's missing or unknown, or when localStorage is blocked. */
export function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(MODE_KEY);
    return isThemeChoice(value) ? value : 'light';
  } catch {
    return 'light';
  }
}

/** Saves the choice. A blocked localStorage is ignored: it holds until the page reloads. */
export function saveChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(MODE_KEY, choice);
  } catch {
    // Nothing to do; R13.2 asks for the choice to keep working without it.
  }
}

export function resolveMode(choice: ThemeChoice, deviceDark: boolean): Mode {
  if (choice === 'system') return deviceDark ? 'dark' : 'light';
  return choice;
}

function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
}

/**
 * Switches the page's tokens (styles/tokens.css) and the browser's own controls.
 * The color-scheme meta tag names the choice too: without it, some phone
 * browsers force-darken a page they think has no dark mode, so an explicit
 * Light still looked dark. System declares both and lets the device decide.
 */
export function applyMode(mode: Mode, choice: ThemeChoice = mode): void {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.dataset.mode = 'dark';
    root.style.colorScheme = 'dark';
  } else {
    delete root.dataset.mode;
    root.style.removeProperty('color-scheme');
  }
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute('content', choice === 'system' ? 'light dark' : choice);
}

let stopFollowing: (() => void) | null = null;

/** Follows the device's light or dark setting while the choice is System, and stops otherwise (R13.8). */
export function followDevice(choice: ThemeChoice): void {
  stopFollowing?.();
  stopFollowing = null;
  const query = choice === 'system' ? deviceQuery() : null;
  if (!query) return;
  const onChange = () => applyMode(resolveMode(choice, query.matches), choice);
  query.addEventListener('change', onChange);
  stopFollowing = () => query.removeEventListener('change', onChange);
}

/** Applies, remembers and, for System, starts following the device. */
export function chooseTheme(choice: ThemeChoice): void {
  applyMode(resolveMode(choice, deviceQuery()?.matches ?? false), choice);
  saveChoice(choice);
  followDevice(choice);
}

/** Called once at startup: index.html set the first paint, this keeps System in step. */
export function startTheme(): void {
  const choice = readChoice();
  applyMode(resolveMode(choice, deviceQuery()?.matches ?? false), choice);
  followDevice(choice);
}
