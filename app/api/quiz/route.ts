import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getViewer } from '@/lib/auth/viewer';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { limitAddress, limitCaller } from '@/lib/server/ip-throttle';
import { llmProvider } from '@/lib/server/llm';
import { MAX_NOTES } from '@/lib/study/quiz.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({ notes: z.string().trim().min(40).max(MAX_NOTES), count: z.number().int().min(3).max(12).optional() }).strict();
const questionSchema = z.object({
  prompt: z.string().min(8).max(400),
  options: z.array(z.string().min(1).max(160)).min(3).max(4),
  answer: z.number().int().min(0).max(3),
  why: z.string().max(400).optional(),
});

/**
 * Quiz questions written by a language model from the student's notes, when
 * a model gateway is configured (lib/server/llm.ts). Without one this answers
 * AI_UNAVAILABLE and the page uses its built-in quiz maker. Notes are sent to
 * the model for this request only and never stored.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const limited = await limitAddress('quiz', request, 120, 60_000)
    ?? await limitCaller('quiz', request, (await getViewer()).user?.id, { account: 6, visitors: 18, windowMs: 60_000 });
  if (limited) return limited;
  const parsed = await parseBody(request, bodySchema, MAX_NOTES * 2 + 2_000, 'INVALID_NOTES');
  if (!parsed.ok) return parsed.response;
  const provider = llmProvider();
  if (!provider) return jsonNoStore({ error: 'AI_UNAVAILABLE' }, 503);
  const count = parsed.data.count ?? 8;
  try {
    const response = await fetch(provider.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${provider.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 2500,
        messages: [
          { role: 'system', content: `You write exam practice questions for a JIIT engineering student from their own notes. Write exactly ${count} multiple-choice questions that test understanding, not trivia, using only facts in the notes. Each has 4 short options, exactly one correct. Reply with JSON only: {"questions":[{"prompt":"...","options":["...","...","...","..."],"answer":0,"why":"one sentence from the notes explaining the answer"}]}` },
          { role: 'user', content: parsed.data.notes },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) return jsonNoStore({ error: 'AI_FAILED' }, 502);
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content ?? '';
    const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    const raw = z.object({ questions: z.array(z.unknown()).max(20) }).safeParse(JSON.parse(json || '{}'));
    if (!raw.success) return jsonNoStore({ error: 'AI_FAILED' }, 502);
    const questions = raw.data.questions
      .map(q => questionSchema.safeParse(q))
      .flatMap(r => (r.success && r.data.answer < r.data.options.length ? [r.data] : []))
      .slice(0, count)
      .map((q, i) => ({ id: `ai:${Date.now().toString(36)}:${i}`, kind: 'ai' as const, prompt: q.prompt, options: q.options, answer: q.answer, why: q.why ?? '' }));
    if (questions.length < 3) return jsonNoStore({ error: 'AI_FAILED' }, 502);
    return jsonNoStore({ questions });
  } catch {
    return jsonNoStore({ error: 'AI_FAILED' }, 502);
  }
}
