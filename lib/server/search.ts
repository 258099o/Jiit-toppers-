import 'server-only';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { VAULT_KIND_LABEL } from '@/lib/vault/classify.mjs';
import { queryVault } from '@/lib/vault/query.mjs';
import { searchCacheKey } from './search-cache-key.mjs';
import { loadVaultIndex } from './vault-index';

export type SearchHit = { id: string; kind: 'note' | 'discussion' | 'hackathon' | 'club' | 'event' | 'announcement' | 'company'; title: string; hint: string; href: string };

const contains = (q: string) => ({ contains: q, mode: 'insensitive' as const });
const clip = (text: string | null | undefined, n = 90) => (text ? (text.length > n ? `${text.slice(0, n - 1)}…` : text) : '');

/**
 * Search content the visitor can already see: approved notes and papers
 * (signed-in students only, like the Study Vault), visible discussions,
 * approved hackathons, published clubs, events and announcements, and
 * companies. Nothing private or pending is returned. Null if the database is down.
 */
export async function searchContent(q: string, signedIn: boolean): Promise<SearchHit[] | null> {
  if (!isDatabaseConfigured()) return null;
  const cacheKey = searchCacheKey(q, signedIn);
  try {
    const cached = await cacheGetJson<SearchHit[]>(cacheKey);
    if (cached) return cached;
    const files = signedIn ? queryVault((await loadVaultIndex()).items, { q, pageSize: 6 }) : null;
    const [threads, hackathons, clubs, events, news, companies] = await Promise.all([
      prisma.discussion.findMany({
        where: { isHidden: false, OR: [{ title: contains(q) }, { body: contains(q) }] },
        select: { id: true, title: true, category: true },
        orderBy: { lastActivityAt: 'desc' },
        take: 5,
      }),
      prisma.hackathon.findMany({
        where: { moderationStatus: 'APPROVED', OR: [{ title: contains(q) }, { description: contains(q) }] },
        select: { id: true, title: true, eventStartDate: true },
        orderBy: { eventEndDate: 'desc' },
        take: 4,
      }),
      prisma.club.findMany({ where: { status: 'PUBLISHED', OR: [{ name: contains(q) }, { description: contains(q) }] }, select: { id: true, name: true, category: true }, take: 4 }),
      prisma.campusEvent.findMany({ where: { status: 'PUBLISHED', OR: [{ title: contains(q) }, { description: contains(q) }] }, select: { id: true, title: true, startsAt: true }, take: 4 }),
      prisma.announcement.findMany({ where: { status: 'PUBLISHED', title: contains(q) }, select: { id: true, title: true }, orderBy: { publishedAt: 'desc' }, take: 4 }),
      prisma.company.findMany({ where: { OR: [{ name: contains(q) }, { description: contains(q) }] }, select: { id: true, name: true }, take: 4 }),
    ]);
    const hits: SearchHit[] = [
      ...(files?.facets.subjects.slice(0, 3) ?? []).map(subject => ({ id: `subject-${subject.slug}`, kind: 'note' as const, title: subject.name, hint: `Subject, ${subject.count} ${subject.count === 1 ? 'file' : 'files'}`, href: `/vault/subject/${subject.slug}` })),
      ...(files?.items ?? []).map(item => ({ id: `note-${item.id}`, kind: 'note' as const, title: item.title, hint: [VAULT_KIND_LABEL[item.kind], item.subject].filter(Boolean).join(', '), href: `/vault?q=${encodeURIComponent(item.title.slice(0, 80))}` })),
      ...threads.map(t => ({ id: `thread-${t.id}`, kind: 'discussion' as const, title: t.title, hint: `Community ${t.category.toLowerCase()}`, href: `/community/${t.id}` })),
      ...hackathons.map(h => ({ id: `hack-${h.id}`, kind: 'hackathon' as const, title: h.title, hint: `Hackathon · starts ${h.eventStartDate}`, href: `/campus?tab=hackathons&q=${encodeURIComponent(h.title)}` })),
      ...clubs.map(c => ({ id: `club-${c.id}`, kind: 'club' as const, title: c.name, hint: `Club · ${clip(c.category, 40)}`, href: '/campus?tab=clubs' })),
      ...events.map(e => ({ id: `event-${e.id}`, kind: 'event' as const, title: e.title, hint: e.startsAt ? `Event · ${e.startsAt.toISOString().slice(0, 10)}` : 'Campus event', href: '/campus?tab=events' })),
      ...news.map(a => ({ id: `news-${a.id}`, kind: 'announcement' as const, title: a.title, hint: 'Announcement', href: '/campus' })),
      ...companies.map(c => ({ id: `company-${c.id}`, kind: 'company' as const, title: c.name, hint: 'Company · placement experiences', href: '/careers' })),
    ];
    await cacheSetJson(cacheKey, hits, 30).catch(() => undefined);
    return hits;
  } catch {
    return null;
  }
}
