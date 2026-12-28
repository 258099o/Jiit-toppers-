'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { FESTIVAL_LOOKS, type FestivalLook } from '@/lib/calendar/festivals.mjs';
import { WEATHERS, type Weather } from '@/lib/world/sky.mjs';

/** How the fort's sky picks its weather and festival. Saved in this browser only. */
export type WorldPrefs = {
  /** live: the real time of day at JIIT; day / night: a fixed look. */
  sky: 'live' | 'day' | 'night';
  weather: 'live' | Weather;
  festival: 'auto' | 'none' | FestivalLook;
  /** People and animals walking about. Never moves when the device asks for reduced motion. */
  life: 'on' | 'off';
};

const KEY = 'jt-world';
const EVENT = 'jt-world-change';
const DEFAULTS: WorldPrefs = { sky: 'live', weather: 'live', festival: 'auto', life: 'on' };
let cache: { raw: string | null; value: WorldPrefs } | null = null;

export function readWorldPrefs(): WorldPrefs {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return DEFAULTS;
  }
  if (cache && cache.raw === raw) return cache.value;
  let value = DEFAULTS;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<WorldPrefs>) : {};
    value = {
      sky: parsed.sky === 'day' || parsed.sky === 'night' ? parsed.sky : 'live',
      weather: parsed.weather === 'live' || WEATHERS.includes(parsed.weather as Weather) ? (parsed.weather as WorldPrefs['weather']) : 'live',
      festival:
        parsed.festival === 'auto' || parsed.festival === 'none' || FESTIVAL_LOOKS.includes(parsed.festival as FestivalLook)
          ? (parsed.festival as WorldPrefs['festival'])
          : 'auto',
      life: parsed.life === 'off' ? 'off' : 'on',
    };
  } catch {
    value = DEFAULTS;
  }
  cache = { raw, value };
  return value;
}

export function writeWorldPrefs(next: WorldPrefs) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: the change still applies until the page reloads.
    cache = { raw: null, value: next };
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeWorldPrefs(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function useWorldPrefs(): [WorldPrefs, (next: WorldPrefs) => void] {
  const prefs = useSyncExternalStore(subscribeWorldPrefs, readWorldPrefs, () => DEFAULTS);
  return [prefs, useCallback((next: WorldPrefs) => writeWorldPrefs(next), [])];
}

export type CampusWeather = {
  place: string;
  observedAt: string | null;
  weather: Weather;
  temperatureC: number | null;
  sunrise: string | null;
  sunset: string | null;
  source: string;
};

let pending: { at: number; promise: Promise<CampusWeather | null> } | null = null;

/** Current weather at JIIT from our /api/weather route, shared across callers for 10 minutes. */
export function fetchCampusWeather(): Promise<CampusWeather | null> {
  if (pending && Date.now() - pending.at < 10 * 60000) return pending.promise;
  const promise = fetch('/api/weather', { signal: AbortSignal.timeout(8_000) })
    .then(r => (r.ok ? (r.json() as Promise<CampusWeather>) : null))
    .catch(() => null);
  pending = { at: Date.now(), promise };
  return promise;
}

/** Live campus weather for display; null while loading or if unavailable. */
export function useCampusWeather() {
  const [state, setState] = useState<{ status: 'loading' | 'ok' | 'unavailable'; data: CampusWeather | null }>({ status: 'loading', data: null });
  useEffect(() => {
    let alive = true;
    void fetchCampusWeather().then(data => {
      if (alive) setState({ status: data ? 'ok' : 'unavailable', data });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
