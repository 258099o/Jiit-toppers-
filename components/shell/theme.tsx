'use client';

import { Monitor, Moon, Sun, SunMoon } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';

import { isNightAtJiit, THEME_PREFERENCES, THEME_STORAGE_KEY as STORAGE_KEY, type ThemePreference } from '@/lib/site/theme-init.mjs';

export type { ThemePreference };
const EVENT = 'jt-theme-change';

/** The saved theme; "auto" (follow the sun at JIIT) when nothing is saved. */
export function readPreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    return value && THEME_PREFERENCES.includes(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
}

export function applyTheme(preference: ThemePreference) {
  const dark =
    preference === 'dark' ||
    (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches) ||
    (preference === 'auto' && isNightAtJiit());
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function subscribe(callback: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onMedia = () => {
    if (readPreference() === 'system') applyTheme('system');
    callback();
  };
  // Auto: check the sun every minute so the theme turns at sunrise and sunset.
  const timer = window.setInterval(() => {
    if (readPreference() === 'auto') applyTheme('auto');
  }, 60000);
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  media.addEventListener('change', onMedia);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
    media.removeEventListener('change', onMedia);
  };
}

export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'auto' as ThemePreference);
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

const THEME_LABEL: Record<ThemePreference, string> = { auto: 'Sunrise and sunset', light: 'Light', dark: 'Dark', system: 'Device' };
const THEME_ICON: Record<ThemePreference, typeof Sun> = { auto: SunMoon, light: Sun, dark: Moon, system: Monitor };

function isResolvedDark(preference: ThemePreference): boolean {
  if (preference === 'dark') return true;
  if (preference === 'light') return false;
  if (preference === 'system') {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return isNightAtJiit();
}

export function ThemeToggle() {
  const [preference, setPreference] = useThemePreference();
  const isDark = isResolvedDark(preference);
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
