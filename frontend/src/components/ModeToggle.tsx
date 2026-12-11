import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

import { applyMode, currentMode, saveMode } from '../lib/mode';
import styles from './Sidebar.module.css';

/** Switches between light and dark mode, named for the mode it switches to (R13.1). */
export function ModeToggle() {
  // Starts from the page, which index.html's script has already put in the saved mode.
  const [mode, setMode] = useState(currentMode);
  const next = mode === 'dark' ? 'light' : 'dark';
  const Icon = mode === 'dark' ? Sun : Moon;

  function toggle() {
    applyMode(next);
    saveMode(next);
    setMode(next);
  }

  return (
    <button type="button" className={`${styles.link} ${styles.toggle}`} onClick={toggle}>
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      {next === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  );
}
