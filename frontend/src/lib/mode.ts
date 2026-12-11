// Light or dark mode, kept in this browser's localStorage (docs/spec.md R13.2). index.html's
// inline script repeats the key and the dark check, so the first paint is already in the mode.

export type Mode = 'light' | 'dark';

export const MODE_KEY = 'accountable-mode';

/** The saved mode. Light unless `dark` is stored, including when localStorage is blocked. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Saves the mode. A blocked localStorage is ignored: the mode holds until the page reloads. */
export function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Nothing to do; R13.2 asks for the toggle to keep working without it.
  }
}

/** Switches the page's tokens (styles/tokens.css) and the browser's own controls. */
export function applyMode(mode: Mode): void {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.dataset.mode = 'dark';
    root.style.colorScheme = 'dark';
  } else {
    delete root.dataset.mode;
    root.style.removeProperty('color-scheme');
  }
}

/** The mode on the page now, which the inline script may have set before the app started. */
export function currentMode(): Mode {
  return document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';
}
