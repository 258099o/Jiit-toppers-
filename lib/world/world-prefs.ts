'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { activeFestival, festivalsToPreview, istYmd, type Festival } from '@/lib/calendar/festivals.mjs';
import { WEATHERS, type Weather } from '@/lib/world/sky.mjs';

/** How the fort's sky picks its weather and festival. Saved in this browser only. */
export type WorldPrefs = {
  /** live: the real time of day at JIIT; day / night: a fixed look. */
  sky: 'live' | 'day' | 'night';
  weather: 'live' | Weather;
  /** auto: on the day; none: never; or the key of a festival to preview. */
  festival: string;
  /** India date the preview was picked on: it ends with that day, so it never hides a real festival later. */
  previewDay: string | null;
  /** People and animals walking about. Never moves when the device asks for reduced motion. */
  life: 'on' | 'off';
};

const KEY = 'jt-world';
const EVENT = 'jt-world-change';
const DEFAULTS: WorldPrefs = { sky: 'live', weather: 'live', festival: 'auto', previewDay: null, life: 'on' };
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
        parsed.festival === 'none' || festivalsToPreview().some(f => f.key === parsed.festival) ? (parsed.festival as string) : 'auto',
      previewDay: typeof parsed.previewDay === 'string' ? parsed.previewDay : null,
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

function subscribeFestival(callback: () => void) {
  const stop = subscribeWorldPrefs(callback);
  // The date can roll over while a page is open.
  const minute = window.setInterval(callback, 60000);
  return () => { stop(); window.clearInterval(minute); };
}

/** The festival to show now on this device: the day's own, the student's preview, or null. Null on the server. */
export function useActiveFestival(): Festival | null {
  return useSyncExternalStore(subscribeFestival, () => activeFestival(readWorldPrefs(), istYmd()), () => null);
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
    .then(async r => {
      if (!r.ok) return null;
      const body = (await r.json()) as (CampusWeather & { available?: boolean }) | null;
      return body && body.available !== false && typeof body.weather === 'string' ? body : null;
    })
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
