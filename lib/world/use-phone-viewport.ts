'use client';

import { useSyncExternalStore } from 'react';

const query = '(max-width: 720px)';
const read = () => window.matchMedia(query).matches;
const subscribe = (listener: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};

/** Mobile background effects are disabled independently of the mascot. */
export function usePhoneViewport() {
  return useSyncExternalStore(subscribe, read, () => true);
}
