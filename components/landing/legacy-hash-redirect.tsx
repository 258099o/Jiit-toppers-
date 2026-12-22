'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { legacyHashRoutes } from '@/lib/site/nav';

/**
 * The previous single-page app used URLs like `/#academics`. Bookmarks and
 * shared links keep working by forwarding those hashes to the new routes.
 */
export function LegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    const target = hash ? legacyHashRoutes[hash] : undefined;
    if (target) router.replace(target);
  }, [router]);
  return null;
}
