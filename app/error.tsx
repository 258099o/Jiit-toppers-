'use client';

import { useEffect } from 'react';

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
    <main className="jt-container jt-error" role="alert">
      <p className="jt-kicker">JIIT TOPPERS</p>
      <h1>Something went wrong.</h1>
      <p className="jt-lead">The page could not be loaded. Please try again.</p>
      <button className="jt-primary" onClick={() => reset()}>Try again</button>
    </main>
  );
}
