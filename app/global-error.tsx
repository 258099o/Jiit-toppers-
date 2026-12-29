'use client';

import { useEffect } from 'react';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      void fetch('/api/telemetry/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: (error?.message || 'Global render error').slice(0, 300),
          digest: error?.digest,
          path: typeof window !== 'undefined' ? window.location.pathname : '/',
          boundary: 'global',
        }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Quiet fallback.
    }
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', padding: 24, fontFamily: 'system-ui, sans-serif', textAlign: 'center', background: '#4a0d16', color: '#fbf1da' }}>
          <section role="alert" aria-labelledby="global-error-title">
            <p style={{ letterSpacing: '.14em', fontSize: 12, fontWeight: 700 }}>JIIT TOPPERS</p>
            <h1 id="global-error-title">Something went wrong.</h1>
            <p>The application could not recover automatically. Please try again.</p>
            <button type="button" onClick={() => reset()} style={{ padding: '12px 16px', borderRadius: 8, background: '#e6c15a', color: '#2a1d05', fontWeight: 700, border: 0, cursor: 'pointer' }}>Try again</button>
          </section>
        </main>
      </body>
    </html>
  );
}
