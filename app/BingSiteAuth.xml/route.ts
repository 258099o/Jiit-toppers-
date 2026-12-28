import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Serves Bing Webmaster Tools XML ownership file when BING_SITE_VERIFICATION is set. */
export function GET() {
  const code = (process.env.BING_SITE_VERIFICATION || process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || '').trim();
  if (!code || !/^[A-Za-z0-9_-]{8,128}$/.test(code)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const xml = `<?xml version="1.0"?>\n<users>\n\t<user>${code}</user>\n</users>\n`;
  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
