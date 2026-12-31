import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { loadCatalogue } from '@/lib/resources/catalogue.mjs';
import { cacheDelete, cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { STUDY_CATALOG, publicCode } from '@/lib/study/catalog.mjs';
import { VAULT_KINDS, examIn, type VaultExam, type VaultKind } from '@/lib/vault/classify.mjs';
import { subjectSlug, type VaultItem } from '@/lib/vault/query.mjs';

const TTL_MS = 60_000;
const VAULT_CACHE_KEY = 'vault:index:v1';
let cached: { at: number; value: Promise<VaultIndex> } | null = null;

export type VaultIndex = { items: VaultItem[]; /** Curated, link-shared files anyone may browse without signing in. */ open: VaultItem[]; /** False when part of the library could not be read. */ complete: boolean };

export function clearVaultIndex() {
  cached = null;
  void cacheDelete(VAULT_CACHE_KEY);
}

const kindOf = (value: string): VaultKind => ((VAULT_KINDS as readonly string[]).includes(value) ? (value as VaultKind) : 'OTHER');

/** The file id inside a Drive or Docs link, used to list a file once however it was added. */
export function driveIdIn(link: string | null) {
  return link?.match(/\/(?:d|folders)\/([A-Za-z0-9_-]{10,})/)?.[1] ?? link?.match(/[?&]id=([A-Za-z0-9_-]{10,})/)?.[1] ?? null;
}

const base = { year: null, exam: null, campus: null, size: null, mime: null, credit: null, download: null, helpful: 0 } as const;
/** Link-shared Drive files can be saved directly; Google Docs and folders cannot. */
const downloadOf = (link: string) => { const id = link.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/)?.[1]; return id ? `https://drive.google.com/uc?export=download&id=${id}` : null; };
/** Only a past paper has an exam: "Tutorial for T1" is still a tutorial. */
const examFor = (kind: VaultKind, title: string) => (kind === 'PYQ' ? examIn(title) : null);
const yearIn = (title: string) => { const match = title.match(/(?<!\d)(20[0-3]\d)(?!\d)/); return match ? Number(match[1]) : null; };

async function driveItems(): Promise<{ item: VaultItem; driveId: string }[]> {
  const rows = await prisma.driveFile.findMany({
    where: { status: 'PUBLISHED', missingAt: null },
    select: { id: true, driveId: true, title: true, mimeType: true, sizeBytes: true, isPublic: true, campus: true, branches: true, semester: true, subject: true, code: true, kind: true, exam: true, year: true, driveCreatedAt: true, createdAt: true },
    take: 20_000,
  });
  return rows.map(row => ({ driveId: row.driveId, item: {
    id: `d_${row.id}`, source: 'drive', title: row.title, kind: kindOf(row.kind), subject: row.subject, subjectSlug: subjectSlug(row.subject), code: row.code,
    semester: row.semester, campus: row.campus, branches: row.branches, year: row.year, exam: row.exam as VaultExam | null,
    addedAt: (row.driveCreatedAt ?? row.createdAt).getTime(), size: row.sizeBytes === null ? null : Number(row.sizeBytes), mime: row.mimeType, credit: null, helpful: 0,
    // Link-shared files open straight from Google; private ones come through this site for signed-in students.
    href: row.isPublic ? `https://drive.google.com/file/d/${row.driveId}/view` : `/api/vault/files/${row.id}`,
    download: row.isPublic && !row.mimeType.startsWith('application/vnd.google-apps.') ? `https://drive.google.com/uc?export=download&id=${row.driveId}` : `/api/vault/files/${row.id}?download=1`,
  } }));
}

async function studentItems(): Promise<VaultItem[]> {
  const rows = await prisma.resource.findMany({
    where: { status: 'APPROVED', sourceUrl: { not: null } },
    select: { id: true, title: true, type: true, sourceUrl: true, createdAt: true, academicYear: true, mimeType: true, uploader: { select: { name: true } }, submission: { select: { semester: true, subjectName: true } }, subject: { select: { name: true, code: true } } },
    orderBy: { createdAt: 'desc' }, take: 10_000,
  });
  return rows.map(row => {
    const subject = row.submission?.subjectName ?? row.subject?.name ?? null;
    return { ...base, id: `s_${row.id}`, source: 'student', title: row.title, kind: kindOf(row.type), subject, subjectSlug: subjectSlug(subject), code: row.subject?.code ?? null, semester: row.submission?.semester ?? null, branches: [], year: row.academicYear ?? yearIn(row.title), exam: examFor(kindOf(row.type), row.title), addedAt: row.createdAt.getTime(), mime: row.mimeType, credit: row.uploader?.name ?? null, href: row.sourceUrl! };
  });
}

function curatedItems(): VaultItem[] {
  return STUDY_CATALOG.flatMap(entry => (entry.links ?? []).map((link, index): VaultItem => ({
    ...base, id: `c_${driveIdIn(link.url) ?? `${entry.code}-${index}`}`, source: 'catalogue', title: link.title, kind: kindOf(link.kind), subject: entry.name, subjectSlug: subjectSlug(entry.name), code: publicCode(entry.code),
    semester: entry.semester, branches: entry.branches ?? [], year: yearIn(link.title), exam: examFor(kindOf(link.kind), link.title), addedAt: 0, credit: link.credit ?? null, href: link.url, download: downloadOf(link.url),
  })));
}

async function publishedItems(): Promise<VaultItem[]> {
  return (await loadCatalogue()).map(entry => ({
    ...base, id: `p_${entry.id}`, source: 'catalogue', title: entry.title, kind: kindOf(entry.category), subject: entry.subject, subjectSlug: subjectSlug(entry.subject), code: null,
    semester: entry.semester, branches: [], year: yearIn(entry.title), exam: examFor(kindOf(entry.category), entry.title), addedAt: 0, credit: entry.uploaderName, href: entry.driveUrl, download: downloadOf(entry.driveUrl),
  }));
}

async function build(): Promise<VaultIndex> {
  const db = isDatabaseConfigured();
  let complete = true;
  const read = async <T,>(work: () => Promise<T>, fallback: T) => { try { return await work(); } catch { complete = false; return fallback; } };
  const [student, published, drive, votes] = await Promise.all([
    db ? read(studentItems, []) : [],
    read(publishedItems, []),
    db ? read(driveItems, []) : [],
    db ? read(() => prisma.vaultVote.groupBy({ by: ['itemId'], _count: { _all: true } }), []) : [],
  ]);
  const helpful = new Map(votes.map(vote => [vote.itemId, vote._count._all]));
  // Student uploads first, so whoever shared a file keeps the credit for it.
  const withId = (item: VaultItem) => ({ item, driveId: driveIdIn(item.href) });
  const once = (entries: { item: VaultItem; driveId: string | null }[]) => {
    const seen = new Set<string>();
    return entries.flatMap(({ item, driveId }) => {
      const key = driveId ?? item.id;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ...item, helpful: helpful.get(item.id) ?? 0 }];
    });
  };
  const curated = curatedItems();
  const metaByDriveId = new Map(
    curated.flatMap(item => {
      const id = driveIdIn(item.href);
      return id ? [[id, { code: item.code, branches: item.branches }]] : [];
    }),
  );
  const codeBySlug = new Map(curated.filter(item => item.code).map(item => [item.subjectSlug, item.code]));
  const enrichedPublished = published.map(item => {
    const id = driveIdIn(item.href);
    const meta = id ? metaByDriveId.get(id) : undefined;
    return {
      ...item,
      code: item.code ?? meta?.code ?? codeBySlug.get(item.subjectSlug) ?? null,
      branches: item.branches.length ? item.branches : (meta?.branches ?? []),
    };
  });
  const listed = [...enrichedPublished, ...curated].map(withId);
  return { items: once([...student.map(withId), ...listed, ...drive]), open: once(listed), complete };
}

/** Every file students may see, from Drive, the curated list and approved uploads. Shared across requests via Redis & process memory. */
export function loadVaultIndex(): Promise<VaultIndex> {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    const value = (async () => {
      const distributed = await cacheGetJson<VaultIndex>(VAULT_CACHE_KEY);
      if (distributed) return distributed;
      const built = await build();
      await cacheSetJson(VAULT_CACHE_KEY, built, built.complete ? 60 : 5);
      return built;
    })();
    const entry = { at: Date.now(), value };
    cached = entry;
    // Try again soon instead of serving half a library for a minute.
    void value.then(index => { if (!index.complete && cached === entry) entry.at = Date.now() - TTL_MS + 5_000; });
  }
  return cached.value;
}
