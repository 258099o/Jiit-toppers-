'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

const STORAGE_EVENT = 'jiit-local-storage-change';

function subscribeToKey(key: string, callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === key) callback();
  };
  const onCustom = (event: Event) => {
    const custom = event as CustomEvent<string>;
    if (custom.detail === key) callback();
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(STORAGE_EVENT, onCustom);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(STORAGE_EVENT, onCustom);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseOrFallback<T>(
  raw: string | null,
  fallback: T,
  validate?: (value: unknown) => value is T,
): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function useLocalStorageState<T>(
  key: string,
  fallback: T,
  validate?: (value: unknown) => value is T,
): [T, (updater: T | ((prev: T) => T)) => void] {
  const subscribe = useCallback((cb: () => void) => subscribeToKey(key, cb), [key]);
  const getSnapshot = useCallback(() => readRaw(key), [key]);
  const getServerSnapshot = useCallback(() => null, []);

  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const value = useMemo(
    () => parseOrFallback(raw, fallback, validate),
    [raw, fallback, validate],
  );

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const current = parseOrFallback(readRaw(key), fallback, validate);
      const next =
        typeof updater === 'function' ? (updater as (prev: T) => T)(current) : updater;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: key }));
      } catch {
        // Ignore quota or privacy-mode storage errors
      }
    },
    [key, fallback, validate],
  );

  return [value, setValue];
}
