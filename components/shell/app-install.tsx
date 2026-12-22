'use client';

import { useEffect, useState } from 'react';
import { Download, Check } from 'lucide-react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

/** Registers the service worker (production only) and keeps the browser's install prompt for later. */
export function ServiceWorkerSetup() {
  useEffect(() => {
    const onPrompt = (event: Event) => { event.preventDefault(); deferred = event as InstallEvent; notify(); };
    const onInstalled = () => { deferred = null; notify(); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => undefined);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  return null;
}

const standalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** "Install the app" for Settings: the browser's own prompt where it exists, instructions elsewhere. */
export function InstallApp() {
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const update = () => force(n => n + 1);
    listeners.add(update);
    const timer = window.setTimeout(() => setInstalled(standalone()), 0);
    return () => { listeners.delete(update); window.clearTimeout(timer); };
  }, []);
  if (installed) return <p className="small"><Check size={14} aria-hidden="true" /> You&apos;re using the installed app.</p>;
  if (deferred) {
    return (
      <button type="button" className="btn btn-brand btn-sm" style={{ justifySelf: 'start' }} onClick={async () => {
        const event = deferred;
        if (!event) return;
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') { deferred = null; setInstalled(true); }
      }}><Download size={14} aria-hidden="true" /> Install JIIT Toppers</button>
    );
  }
  return (
    <p className="small muted" style={{ margin: 0 }}>
      On Android, open the browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>. On iPhone, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
    </p>
  );
}
