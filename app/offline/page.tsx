import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };

/** Served by the service worker when a navigation fails because the network is unavailable. */
export default function OfflinePage() {
  return (
    <main className="container" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card stack" style={{ maxWidth: 480 }}>
        <h1 className="h2">You&apos;re offline</h1>
        <p className="muted">Reconnect to the internet and reload to continue. Account pages are not saved for offline viewing to protect your privacy.</p>
        <p className="tiny muted">Your locally stored data is not deleted by going offline.</p>
      </div>
    </main>
  );
}
