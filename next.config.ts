import type { NextConfig } from 'next';
import { contentSecurityPolicy, FILE_POLICY } from './lib/http/csp.mjs';

// Pages rendered on each request get a stricter one, with a nonce, from proxy.ts.
const CSP = contentSecurityPolicy({ dev: process.env.NODE_ENV === 'development' });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Enable Next.js response compression; Vercel's edge negotiates Brotli where supported.
  compress: true,

  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Topper's voice conversation needs the microphone on this site only.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      {
        // Study Vault files are shown in a preview on this site's own pages.
        source: '/api/vault/files/:id',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: FILE_POLICY },
        ],
      },
      {
        // The opening screen's pictures: kept for a month, so later visits open at once.
        source: '/intro/:file',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        // The service worker must always be fresh so updates reach installed apps.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default nextConfig;
