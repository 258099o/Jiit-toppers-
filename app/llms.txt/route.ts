import { NextResponse } from 'next/server';
import { buildLlmsTxt } from '@/lib/site/seo';

export const dynamic = 'force-static';

export function GET() {
  return new NextResponse(buildLlmsTxt(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
