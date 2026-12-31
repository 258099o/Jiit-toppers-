'use client';

/** What the service worker answered when something was shared to the installed app (public/sw.js). */
export type SharedResult = 'ready' | 'large' | 'type' | 'empty' | 'failed' | 'missed';
const RESULTS: SharedResult[] = ['ready', 'large', 'type', 'empty', 'failed', 'missed'];
export const sharedResult = (value: unknown): SharedResult | null => RESULTS.find(result => result === value) ?? null;

export const SHARED_PROBLEMS: Record<Exclude<SharedResult, 'ready'>, string> = {
  large: 'That was too large to be a portal page. Share one page’s text, or a PDF under 5 MB.',
  type: 'Only text and PDF files can be shared to My JIIT.',
  empty: 'Nothing arrived. Share the page’s text or its PDF again, or paste it below.',
  failed: 'That could not be opened. Share it again, or paste it below.',
  missed: 'The app was still starting. Share it again now, or paste it below.',
};

const CACHE = 'jt-share';
const PLACE = '/portal/share';

/** Takes the shared text or PDF out of this device's store, once. */
export async function takeShared(): Promise<string | Uint8Array | null> {
  try {
    const cache = await window.caches.open(CACHE);
    const kept = await cache.match(PLACE);
    await window.caches.delete(CACHE);
    if (!kept) return null;
    return kept.headers.get('Content-Type') === 'application/pdf' ? new Uint8Array(await kept.arrayBuffer()) : await kept.text();
  } catch {
    return null;
  }
}
