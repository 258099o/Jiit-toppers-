'use client';

import { useEffect } from 'react';
import { canonicalRedirect } from '@/lib/site/canonical-host.mjs';
import { SITE_URL } from '@/lib/site/seo';

/**
 * The server already redirects page loads on a one-off deploy address. A tab
 * that was open before that (or restored by the browser) still sends sign-in
 * requests to the refused address, so it moves itself to the main address.
 */
export function CanonicalHostGuard({ env }: { env: string | undefined }) {
  useEffect(() => {
    const target = canonicalRedirect({ host: window.location.host, env, siteUrl: SITE_URL, path: window.location.pathname, search: window.location.search });
    if (target) window.location.replace(target + window.location.hash);
  }, [env]);
  return null;
}

/** When this page is on an address sign-in refuses, the message that says where to go instead. */
export function wrongHostMessage(): string | null {
  try {
    const main = new URL(SITE_URL).hostname;
    const here = window.location.hostname;
    return here !== main && here.endsWith('.vercel.app') ? `This address can't sign in. Open ${main} and sign in there.` : null;
  } catch {
    return null;
  }
}
