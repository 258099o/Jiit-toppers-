import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { allowAsync } from '@/lib/server/ip-throttle'
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const feedbackSchema = z.object({
  rating: z.enum(['up', 'down']),
  source: z.enum(['server', 'device', 'facts']),
  // Only the question is kept, so answers that missed can be improved.
  question: z.string().trim().max(300),
}).strict();

/** A signed-in student rates one of Topper's answers. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  if (!(await allowAsync('assistant-feedback', request, 30, 10 * 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const parsed = await parseBody(request, feedbackSchema, 2_000, 'INVALID_FEEDBACK');
  if (!parsed.ok) return parsed.response;
  try {
    await prisma.auditEvent.create({
      data: { actorId: auth.user.id, action: `assistant.feedback.${parsed.data.rating}`, entityType: 'assistant', entityId: parsed.data.source, metadata: { question: parsed.data.question } },
    });
    return jsonNoStore({ ok: true });
  } catch {
    return databaseUnavailable();
  }
}
