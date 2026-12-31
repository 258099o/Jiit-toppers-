
import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { sameOrigin } from '@/lib/http/api';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { limitAddress, limitCaller } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RAG_API_URL = process.env.RAG_API_URL;

type RagSource = {
  title?: string;
};

export async function POST(request: NextRequest) {

  if (!sameOrigin(request)) {
    return NextResponse.json(
      { error: 'ORIGIN_NOT_ALLOWED' },
      { status: 403 }
    );
  }

  const busy = { reply: 'Too many questions at once. Please try again in a minute.' };
  const limited = await limitAddress('assistant', request, 400, 60_000, busy)
    ?? await limitCaller('assistant', request, (await getViewer()).user?.id, { account: 20, visitors: 60, windowMs: 60_000 }, busy);
  if (limited) return limited;

  if (!RAG_API_URL) {
    return NextResponse.json(
      { error: 'RAG_NOT_CONFIGURED' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const parsedBody = await readJsonBounded(request, 16_000);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'Invalid JSON request.' },
      { status: parsedBody.reason === 'TOO_LARGE' ? 413 : 400 }
    );
  }

  const body = parsedBody.value;
  const message = body && typeof body === 'object' && !Array.isArray(body)
    && typeof body.message === 'string'
    ? body.message.trim()
    : '';

  if (!message || message.length > 4000) {
    return NextResponse.json(
      { error: 'Enter a question of up to 4000 characters.' },
      { status: 400 }
    );
  }

  try {
    // Translate Topper's "message" into the Flask API's "question".
    const upstream = await fetch(RAG_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ question: message }),
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    });

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: data?.error || `RAG server returned HTTP ${upstream.status}.`,
        },
        { status: 502 }
      );
    }

    const answer = String(data?.answer ?? data?.reply ?? '').trim();

    if (!answer) {
      return NextResponse.json(
        { error: 'The RAG server returned an empty answer.' },
        { status: 502 }
      );
    }

    const sources: RagSource[] = Array.isArray(data?.sources)
      ? data.sources.filter(
          (source: unknown): source is RagSource =>
            Boolean(
              source &&
              typeof source === 'object' &&
              typeof (source as RagSource).title === 'string'
            )
        )
      : [];

    const sourceText = sources.length
      ? '\n\n**Sources**\n' +
        sources.map(source => `- ${source.title}`).join('\n')
      : '';

    return NextResponse.json(
      {
        reply: answer + sourceText,
        mode: 'assistant_llm',
        links: [],
      },
      {
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (error) {
    console.error('Topper RAG connection failed:', error);

    return NextResponse.json(
      {
        error: 'Could not connect to the RAG server. Check its URL and availability.',
      },
      { status: 502 }
    );
  }
}
