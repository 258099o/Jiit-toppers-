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

/** iPhone and iPad can't install an APK, so the Android download is never offered there. */
const ios = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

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

/** Where the signed Android app is served from: this site itself, so the download never leaves it. */
export const APK_PATH = '/downloads/jiit-toppers.apk';
let apkCheck: Promise<number | null> | null = null;

/** The APK's size in bytes if it is published on this site, else null. Checked once per page load. */
function apkSize() {
  apkCheck ??= fetch(APK_PATH, { method: 'HEAD', cache: 'no-store' })
    .then(r => (r.ok ? Number(r.headers.get('content-length')) || 0 : null))
    .catch(() => null);
  return apkCheck;
}

/**
 * "Get the Android app": downloads the APK straight from this site in one tap
 * (no redirect, no store page). If no APK is published yet it falls back to
 * installing the web app, and on an installed app it says so.
 */
export function GetAndroidApp({ compact = false }: { compact?: boolean }) {
  const [size, setSize] = useState<number | null | undefined>(undefined);
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    let live = true;
    void apkSize().then(s => { if (live) setSize(s); });
    const update = () => force(n => n + 1);
    listeners.add(update);
    const timer = window.setTimeout(() => setInstalled(standalone()), 0);
    return () => { live = false; listeners.delete(update); window.clearTimeout(timer); };
  }, []);
  if (installed || size === undefined) return null;
  if (size !== null && !ios()) {
    const mb = size ? ` (${(size / 1_048_576).toFixed(1)} MB)` : '';
    return (
      <a className={`btn btn-brand ${compact ? 'btn-sm' : ''}`} href={APK_PATH} download="JIIT-Toppers.apk" type="application/vnd.android.package-archive">
        <Download size={16} aria-hidden="true" /> Download Android app{mb}
      </a>
    );
  }
  return compact ? (deferred ? <InstallApp /> : null) : <InstallApp />;
}

/**
 * The header's "Get app": the same one-tap APK download, kept small. Hidden
 * inside the installed app, on iPhone, and when no APK is published.
 */
export function HeaderGetApp() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (standalone() || ios()) return;
    let live = true;
    void apkSize().then(s => { if (live) setShow(s !== null); });
    return () => { live = false; };
  }, []);
  if (!show) return null;
  return (
    <a className="btn btn-secondary btn-sm header-get-app" href={APK_PATH} download="JIIT-Toppers.apk" type="application/vnd.android.package-archive" aria-label="Get app (Android)" title="Download the Android app">
      <Download size={15} aria-hidden="true" />
      <span className="header-get-app-label">Get app</span>
    </a>
  );
}
