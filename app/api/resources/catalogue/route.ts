import { NextResponse } from 'next/server';
import { loadCatalogue, withCuratedLinks } from '@/lib/resources/catalogue.mjs';
import { STUDY_CATALOG } from '@/lib/study/catalog.mjs';

export const runtime = 'nodejs';

/** Published and curated study links. The curated ones are part of this site, so they are listed even when the published catalogue cannot be read. */
export async function GET() {
  try {
    const resources = withCuratedLinks(await loadCatalogue(), STUDY_CATALOG);
    return NextResponse.json({ resources }, { headers: { 'Cache-Control': 'public, max-age=300' } });
  } catch {
    return NextResponse.json({ resources: withCuratedLinks([], STUDY_CATALOG) }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
