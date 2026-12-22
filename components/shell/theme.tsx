'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';

import { THEME_STORAGE_KEY as STORAGE_KEY } from '@/lib/site/theme-script';

export type ThemePreference = 'light' | 'dark' | 'system';
const EVENT = 'jt-theme-change';

function readPreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(preference: ThemePreference) {
  const dark = preference === 'dark' || (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function subscribe(callback: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onMedia = () => {
    if (readPreference() === 'system') applyTheme('system');
    callback();
  };
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  media.addEventListener('change', onMedia);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
    media.removeEventListener('change', onMedia);
  };
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'system' as ThemePreference);
  const setPreference = useCallback((next: ThemePreference) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode: still apply for this page view.
    }
    applyTheme(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [preference, setPreference];
}

export function ThemeToggle() {
  const [preference, setPreference] = useThemePreference();
  const next: ThemePreference = preference === 'light' ? 'dark' : preference === 'dark' ? 'system' : 'light';
  const label = `Theme: ${preference}. Switch to ${next}.`;
  return (
    <button type="button" className="icon-btn" onClick={() => setPreference(next)} aria-label={label} title={label}>
      {preference === 'light' ? <Sun size={17} /> : preference === 'dark' ? <Moon size={17} /> : <Monitor size={17} />}
    </button>
  );
}

export function ThemeSelector() {
  const [preference, setPreference] = useThemePreference();
  const options: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];
  return (
    <div className="chip-group" role="radiogroup" aria-label="Colour theme">
      {options.map(({ value, label, icon: Icon }) => (
        <button key={value} type="button" role="radio" aria-checked={preference === value} className={`chip${preference === value ? ' is-active' : ''}`} onClick={() => setPreference(value)}>
          <Icon size={15} aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  );
}
