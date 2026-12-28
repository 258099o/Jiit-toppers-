'use client';

import { useSyncExternalStore } from 'react';

/**
 * Talks to the JIIT Toppers Connect browser add-on (extension/), which brings
 * the student's session over from JIIT's own portal after they sign in there.
 * Messages stay inside this page: the add-on's site script listens for them.
 */
const FROM_PAGE = 'jiit-toppers';
const FROM_ADDON = 'jiit-toppers-connect';

type AddonMessage = { source?: unknown; type?: unknown; handoff?: unknown };

let present = false;
const listeners = new Set<() => void>();

function setPresent(value: boolean) {
  if (present === value) return;
  present = value;
  listeners.forEach(listener => listener());
}

const ask = (type: 'hello' | 'connect' | 'forget', extra: { stay?: boolean } = {}) =>
  window.postMessage({ source: FROM_PAGE, type, ...extra }, window.location.origin);

/** Looks for the add-on and passes on every session it brings. */
export function listenToAddon(onSession: (handoff: string) => void) {
  const onMessage = (event: MessageEvent<AddonMessage | null>) => {
    if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== FROM_ADDON) return;
    if (event.data.type === 'ready') setPresent(true);
    else if (event.data.type === 'gone') setPresent(false);
    else if (event.data.type === 'session' && typeof event.data.handoff === 'string') onSession(event.data.handoff);
  };
  window.addEventListener('message', onMessage);
  ask('hello');
  return () => window.removeEventListener('message', onMessage);
}

/** Opens the JIIT portal and waits for the student to sign in there. */
export const connectWithAddon = (stay: boolean) => ask('connect', { stay });

/** Stops the add-on from bringing over any later session. */
export const forgetAddonSession = () => ask('forget');

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function useConnectAddon() {
  return useSyncExternalStore(subscribe, () => present, () => false);
}
