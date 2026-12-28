import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';

const TTL_MS = 5 * 60_000;
let cached: { at: number; value: Promise<PopularSubject[]> } | null = null;

export type PopularSubject = { slug: string; opens: number };

const dayOf = (time: number) => new Date(new Date(time).toISOString().slice(0, 10));

/** Adds one to today's count. Counting is a nicety, so a failure is never the reader's problem. */
export async function countSubjectOpen(slug: string) {
  if (!isDatabaseConfigured()) return;
  try {
    if (!(await loadVaultIndex()).items.some(item => item.subjectSlug === slug)) return;
    const day = dayOf(Date.now());
    await prisma.vaultSubjectOpen.upsert({ where: { day_slug: { day, slug } }, create: { day, slug }, update: { opens: { increment: 1 } } });
  } catch { /* The table may not exist yet, or two first opens met. */ }
}

/** The subjects opened most in the last seven days. Empty when that is not known. */
export function popularSubjects(): Promise<PopularSubject[]> {
  if (!isDatabaseConfigured()) return Promise.resolve([]);
  if (!cached || Date.now() - cached.at > TTL_MS) {
    const value = prisma.vaultSubjectOpen
      .groupBy({ by: ['slug'], where: { day: { gte: dayOf(Date.now() - 6 * 86_400_000) } }, _sum: { opens: true }, orderBy: { _sum: { opens: 'desc' } }, take: 12 })
      .then(rows => rows.map(row => ({ slug: row.slug, opens: row._sum.opens ?? 0 })))
      .catch(() => []);
    cached = { at: Date.now(), value };
  }
  return cached.value;
}
