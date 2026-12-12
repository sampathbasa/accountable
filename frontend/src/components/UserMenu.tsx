import { Check, LogOut } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';

import { signOut, useSession } from '../auth/session';
import { initialsOf } from '../lib/initials';
import { chooseTheme, readChoice, type ThemeChoice } from '../lib/mode';
import styles from './UserMenu.module.css';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

function isThemeChoice(value: string): value is ThemeChoice {
  return THEMES.some((theme) => theme.value === value);
}

/** The initials button and its menu: who you are, the theme, and Sign out (R14.9, R13.1). */
export function UserMenu() {
  const session = useSession();
  const [choice, setChoice] = useState(readChoice);
  if (!session) return null;

  function choose(value: string) {
    if (!isThemeChoice(value)) return;
    chooseTheme(value);
    setChoice(value);
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={styles.trigger} aria-label="Your menu">
        {initialsOf(session.email)}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={styles.content} align="end" sideOffset={8}>
          <DropdownMenu.Label className={styles.email}>{session.email}</DropdownMenu.Label>
          <DropdownMenu.Separator className={styles.separator} />
          <DropdownMenu.Group>
            <DropdownMenu.Label className={styles.heading}>Theme</DropdownMenu.Label>
            <DropdownMenu.RadioGroup value={choice} onValueChange={choose}>
              {THEMES.map(({ value, label }) => (
                <DropdownMenu.RadioItem
                  key={value}
                  value={value}
                  className={styles.item}
                  onSelect={(e) => e.preventDefault()}
                >
                  {label}
                  <DropdownMenu.ItemIndicator className={styles.check}>
                    <Check size={16} aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Group>
          <DropdownMenu.Separator className={styles.separator} />
          <DropdownMenu.Item className={styles.item} onSelect={() => void signOut()}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
