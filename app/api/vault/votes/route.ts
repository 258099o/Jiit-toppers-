import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { studentDb } from '@/lib/db/as-student';
import { prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ id: z.string().regex(/^[a-z]_[A-Za-z0-9_-]{1,97}$/), helpful: z.boolean() }).strict();

/** Marks a vault file as helpful, or takes the mark back. One per student per file. */
export async function PUT(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, schema, 1_000, 'INVALID_VOTE');
  if (!parsed.ok) return parsed.response;
  const { id, helpful } = parsed.data;
  try {
    const item = (await loadVaultIndex()).items.find(entry => entry.id === id);
    if (!item) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const key = { userId: auth.user.id, itemId: id };
    if (helpful) await studentDb(auth.user.id).vaultVote.createMany({ data: [key], skipDuplicates: true });
    else await studentDb(auth.user.id).vaultVote.deleteMany({ where: key });
    const count = await prisma.vaultVote.count({ where: { itemId: id } });
    item.helpful = count;
    return jsonNoStore({ helpful: count, voted: helpful });
  } catch {
    return databaseUnavailable();
  }
}
