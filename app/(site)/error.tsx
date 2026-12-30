'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

/** Route-group boundary inside the glass shell so page errors recover cleanly without dropping navigation. */
export default function SiteSegmentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void fetch('/api/telemetry/error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: error?.message || 'Unknown route error',
        digest: error?.digest,
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
        boundary: 'route',
      }),
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="container section">
      <div className="card gate-card stack" style={{ marginInline: 'auto' }}>
        <span className="empty-icon" aria-hidden="true"><AlertTriangle size={24} /></span>
        <h1 className="h3" style={{ margin: 0 }}>Something slipped off balance</h1>
        <p className="muted" style={{ margin: 0 }}>
          That view hit an unexpected snag. Your saved local data on this device is untouched — try reloading this section or head home.
        </p>
        <div className="row gate-actions">
          <button type="button" className="btn btn-brand" onClick={() => reset()}>
            <RotateCcw size={16} aria-hidden="true" /> Try again
          </button>
          <Link href="/" className="btn btn-secondary">
            <Home size={16} aria-hidden="true" /> Home
          </Link>
        </div>
      </div>
    </div>
  );
}
