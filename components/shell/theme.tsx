'use client';

import { Moon, Sun } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';

import { normalizeTheme, THEME_PREFERENCES, THEME_STORAGE_KEY as STORAGE_KEY, type ThemePreference } from '@/lib/site/theme-init.mjs';

export type { ThemePreference };
const EVENT = 'jt-theme-change';

/** The foreground preference is manual; the sky has its own clock. */
let temporaryPreference: ThemePreference | undefined;

export function readPreference(): ThemePreference {
  if (temporaryPreference) return temporaryPreference;
  try {
    return normalizeTheme(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'light';
  }
}

export function applyTheme(preference: ThemePreference) {
  document.documentElement.dataset.theme = preference;
}

function subscribe(callback: () => void) {
  const onChange = () => {
    applyTheme(readPreference());
    callback();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    temporaryPreference = undefined;
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onStorage);
  // An account sync can arrive before this control hydrates.
  applyTheme(readPreference());
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'light' as ThemePreference);
  const setPreference = useCallback((next: ThemePreference) => {
    temporaryPreference = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      temporaryPreference = undefined;
    } catch {
      // Private mode: still apply for this page view.
    }
    applyTheme(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [preference, setPreference];
}

const THEME_LABEL: Record<ThemePreference, string> = { light: 'Light', dark: 'Dark' };
const THEME_ICON: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon };

export function ThemeToggle() {
  const [preference, setPreference] = useThemePreference();
  const isDark = preference === 'dark';
  const next: ThemePreference = isDark ? 'light' : 'dark';
  const label = `Theme: ${isDark ? 'Dark' : 'Light'}. Switch to ${isDark ? 'Light' : 'Dark'}.`;
  const Icon = isDark ? Moon : Sun;
  return (
    <button type="button" className="icon-btn" onClick={() => setPreference(next)} aria-label={label} title={label}>
      <Icon size={17} />
    </button>
  );
}

export function ThemeSelector() {
  const [preference, setPreference] = useThemePreference();
  return (
    <div className="chip-group" role="radiogroup" aria-label="Colour theme">
      {THEME_PREFERENCES.map(value => {
        const Icon = THEME_ICON[value];
        return (
          <button key={value} type="button" role="radio" aria-checked={preference === value} className={`chip${preference === value ? ' is-active' : ''}`} onClick={() => setPreference(value)}>
            <Icon size={15} aria-hidden="true" /> {THEME_LABEL[value]}
          </button>
        );
      })}
    </div>
  );
}
