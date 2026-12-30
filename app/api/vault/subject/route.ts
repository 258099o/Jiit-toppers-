import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getViewer } from '@/lib/auth/viewer';
import { jsonNoStore, trackApiTiming } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { limitAddress } from '@/lib/server/ip-throttle';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { subjectShelf } from '@/lib/vault/query.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const querySchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]{1,80}$/),
});

/**
 * Returns one subject's grouped materials (`Notes`, `Tutorials`, `Lab`, `PYQ`, `Books`)
 * for opening its Sandook inline on `/vault`. Visitors only receive curated public (`open`)
 * entries so private Drive items stay restricted to signed-in students.
 */
export async function GET(request: NextRequest) {
  return trackApiTiming('/api/vault/subject', request, async () => {
    const blocked = await limitAddress('vault:subject', request, 120, 60_000);
    if (blocked) return blocked;
    const parsed = querySchema.safeParse({ slug: request.nextUrl.searchParams.get('slug') ?? '' });
    if (!parsed.success) return jsonNoStore({ error: 'INVALID_SUBJECT' }, 400);

    const [viewer, index] = await Promise.all([getViewer(), loadVaultIndex()]);
    const user = viewer.user;
    const pool = user ? index.items : index.open;
    const shelf = subjectShelf(pool, parsed.data.slug);
    if (!shelf) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

    const ids = shelf.groups.flatMap(g => g.items.map(item => item.id));
    const voted = user && ids.length
      ? await prisma.vaultVote
          .findMany({ where: { userId: user.id, itemId: { in: ids } }, select: { itemId: true } })
          .then(rows => rows.map(r => r.itemId))
          .catch(() => [])
      : [];

    return jsonNoStore({ shelf, voted, canVote: Boolean(user) });
  });
}
