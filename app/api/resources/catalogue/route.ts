import { NextResponse } from 'next/server';
import { loadCatalogue } from '@/lib/resources/catalogue.mjs';

export const runtime = 'nodejs';
export async function GET() {
  try {
    return NextResponse.json({ resources: await loadCatalogue() });
  } catch {
    return NextResponse.json({ error: 'CATALOGUE_UNAVAILABLE' }, { status: 503 });
  }
}
