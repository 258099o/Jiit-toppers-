'use client';

import { useEffect } from 'react';
import { BrandCrest } from '@/components/shell/brand-crest';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      void fetch('/api/telemetry/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: (error?.message || 'Route render error').slice(0, 300),
          digest: error?.digest,
          path: typeof window !== 'undefined' ? window.location.pathname : '/',
          boundary: 'route',
        }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Never cascade from error reporting.
    }
  }, [error]);

  return (
    <main className="gate-page" role="alert">
      <div className="card gate-card">
        <BrandCrest size={64} />
        <h1>Something went wrong.</h1>
        <p>The page could not be loaded. Please try again.</p>
        <button type="button" className="btn btn-primary" onClick={() => reset()}>Try again</button>
      </div>
    </main>
  );
}
