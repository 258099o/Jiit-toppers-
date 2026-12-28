import { after, type NextRequest } from 'next/server';
import { z } from 'zod';
import { guard, jsonNoStore, trackApiTiming } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';
import { refreshStaleFolder } from '@/lib/server/vault-drive';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { BRANCH_CODES } from '@/lib/study/branches.mjs';
import { VAULT_KINDS } from '@/lib/vault/classify.mjs';
import { SORTS, queryVault, recommend } from '@/lib/vault/query.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const idList = z.string().max(6000).transform(value => value.split(',').filter(id => /^[a-z]_[A-Za-z0-9_-]{1,100}$/.test(id)).slice(0, 100));
const schema = z.object({
  q: z.string().trim().max(80).optional(),
  campus: z.enum(['62', '128']).optional(),
  branch: z.string().refine(code => (BRANCH_CODES as readonly string[]).includes(code)).optional(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  subject: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  kind: z.enum(VAULT_KINDS as unknown as [string, ...string[]]).optional(),
  year: z.coerce.number().int().min(2000).max(2039).optional(),
  sort: z.enum(SORTS as unknown as [string, ...string[]]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  ids: idList.optional(),
  /** Files already opened on this device; used only to choose suggestions. */
  opened: idList.optional(),
  suggest: z.enum(['1']).optional(),
});

/** Search, filter and page the Study Vault. */
export async function GET(request: NextRequest) {
  return trackApiTiming('/api/vault', request, async () => {
    if (!(await allowAsync('vault:get', request, 120, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
    const auth = await guard(request, { rateLimit: false });
    if (!auth.ok) return auth.response;
    const parsed = schema.safeParse(Object.fromEntries([...request.nextUrl.searchParams].filter(([, value]) => value !== '')));
    if (!parsed.success) return jsonNoStore({ error: 'INVALID_FILTER' }, 400);
    const { opened, suggest, ...params } = parsed.data;

    const index = await loadVaultIndex();
    const result = queryVault(index.items, params);
    const suggested = suggest ? recommend(index.items, { semester: params.semester ?? auth.user.currentSemester, branch: params.branch ?? auth.user.branch?.code, opened }) : [];
    const shown = [...result.items, ...suggested].map(item => item.id);
    const voted = shown.length
      ? await prisma.vaultVote.findMany({ where: { userId: auth.user.id, itemId: { in: shown } }, select: { itemId: true } }).catch(() => [])
      : [];
    after(() => refreshStaleFolder().catch(() => undefined));
    return jsonNoStore({ ...result, suggested, voted: voted.map(vote => vote.itemId), complete: index.complete, libraryTotal: index.items.length });
  });
}
