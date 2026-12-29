import type { Metadata } from 'next';
import { BrandCrest } from '@/components/shell/brand-crest';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };

/** Served by the service worker when a navigation fails because the network is unavailable. */
export default function OfflinePage() {
  return (
    <main className="gate-page">
      <div className="card gate-card">
        <BrandCrest size={64} />
        <h1>You&apos;re offline</h1>
        <p>Reconnect to the internet and reload to continue. Account pages are not saved for offline viewing to protect your privacy.</p>
        <p className="tiny muted">Your locally stored data is not deleted by going offline.</p>
      </div>
    </main>
  );
}
