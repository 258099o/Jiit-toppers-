import fs from 'node:fs/promises';
import path from 'node:path';
import type { Hackathon as PrismaHackathon } from '@prisma/client';
import {
  applyAdminReviewAction,
  buildSeedStoreRecords,
  createPendingHackathonRecord,
  dedupeHackathons,
  deleteHackathonRecord,
  findDuplicateHackathon,
  hackathonRequestLockKeys,
  isDuplicateHackathon,
  purgeCompletedRecords,
  toPublicHackathonView,
  type HackathonSourceKind,
  type StoredHackathonRecord,
} from './hackathon-moderation';
import { discoverUpcomingHackathons, type DiscoveredHackathonCandidate } from './hackathon-discovery';
import { getTodayIsoDate, type ValidatedHackathonPayload } from './hackathon-validation';
import { LEGACY_SAMPLE_HACKATHON_IDS } from './hackathons.mjs';

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'hackathons-store.json');
const SYNC_TTL_MS = 6 * 60 * 60 * 1000;
const MANUAL_SYNC_COOLDOWN_MS = 30_000;
let lastAutoSyncAt = 0;

function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function mapPrismaRow(row: PrismaHackathon): StoredHackathonRecord {
  return {
    id: row.id,
    title: row.title,
    organizer: row.organizer,
    level: row.level as StoredHackathonRecord['level'],
    mode: row.mode as StoredHackathonRecord['mode'],
    scope: row.scope as StoredHackathonRecord['scope'],
    city: row.city,
    state: row.state,
    venue: row.venue,
    registrationDeadline: row.registrationDeadline,
    eventStartDate: row.eventStartDate,
    eventEndDate: row.eventEndDate,
    teamMin: row.teamMin,
    teamMax: row.teamMax,
    prizePool: row.prizePool,
    tracks: row.tracks,
    url: row.url,
    description: row.description,
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: row.notes,
    isCustom: false,
    moderationStatus: row.moderationStatus,
    sourceKind: row.sourceKind,
    urlCheckStatus: row.urlCheckStatus,
    submittedByName: row.submittedByName ?? '',
    submittedByEmail: row.submittedByEmail,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const hideLegacySamples = { NOT: { sourceKind: 'CURATED' as const, id: { in: LEGACY_SAMPLE_HACKATHON_IDS } } };
const isLegacySample = (r: StoredHackathonRecord) => r.sourceKind === 'CURATED' && LEGACY_SAMPLE_HACKATHON_IDS.includes(r.id);

async function readFileRecords(now = new Date()): Promise<StoredHackathonRecord[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  let records: StoredHackathonRecord[];
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    records = Array.isArray(parsed) ? (parsed as StoredHackathonRecord[]) : buildSeedStoreRecords(now);
  } catch {
    records = buildSeedStoreRecords(now);
    await writeFileRecords(records);
  }

  const purged = purgeCompletedRecords(records, now);
  if (purged.purgedCount > 0) {
    await writeFileRecords(purged.active);
  }
  return purged.active.filter(r => !isLegacySample(r));
}

async function writeFileRecords(records: StoredHackathonRecord[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(records, null, 2) + '\n', 'utf8');
  await fs.rename(tempPath, STORE_FILE);
}

async function ensurePrismaSeededAndPurged(now = new Date()): Promise<number> {
  const { prisma } = await import('@/lib/prisma');
  const todayIso = getTodayIsoDate(now);

  // Automatic deletion of completed hackathons (eventEndDate < today)
  const deleted = await prisma.hackathon.deleteMany({
    where: { eventEndDate: { lt: todayIso } },
  });

  const existingCount = await prisma.hackathon.count();
  if (existingCount === 0) {
    const seeds = buildSeedStoreRecords(now);
    if (seeds.length > 0) {
      await prisma.hackathon.createMany({
        data: seeds.map((s) => ({
          id: s.id,
          title: s.title,
          organizer: s.organizer,
          level: s.level,
          mode: s.mode,
          scope: s.scope,
          city: s.city,
          state: s.state,
          venue: s.venue,
          registrationDeadline: s.registrationDeadline,
          eventStartDate: s.eventStartDate,
          eventEndDate: s.eventEndDate,
          teamMin: s.teamMin,
          teamMax: s.teamMax,
          prizePool: s.prizePool,
          tracks: s.tracks,
          url: s.url,
          description: s.description,
          notes: s.notes,
          moderationStatus: 'APPROVED',
          sourceKind: 'CURATED',
          urlCheckStatus: 'CURATED',
          submittedByName: '',
          reviewedAt: now,
        })),
        skipDuplicates: true,
      });
    }
  }

  return deleted.count;
}

function toCuratedStoreRecord(candidate: DiscoveredHackathonCandidate, now: Date): StoredHackathonRecord {
  const stamp = now.toISOString();
  return {
    id: candidate.id,
    title: candidate.title,
    organizer: candidate.organizer,
    level: candidate.level,
    mode: candidate.mode,
    scope: candidate.scope,
    city: candidate.city,
    state: candidate.state,
    venue: candidate.venue,
    registrationDeadline: candidate.registrationDeadline,
    eventStartDate: candidate.eventStartDate,
    eventEndDate: candidate.eventEndDate,
    teamMin: candidate.teamMin,
    teamMax: candidate.teamMax,
    prizePool: candidate.prizePool,
    tracks: [...candidate.tracks],
    url: candidate.url,
    description: candidate.description,
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: candidate.notes,
    isCustom: false,
    moderationStatus: 'APPROVED',
    sourceKind: 'CURATED',
    urlCheckStatus: candidate.urlCheckStatus,
    submittedByName: '',
    submittedByEmail: null,
    reviewedAt: stamp,
    rejectionReason: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function shouldSyncAutoDiscoveredHackathons(now = new Date()): boolean {
  return lastAutoSyncAt === 0 || now.getTime() - lastAutoSyncAt >= SYNC_TTL_MS;
}

export async function syncAutoDiscoveredHackathons(options: { force?: boolean } = {}) {
  const now = new Date();
  const elapsed = now.getTime() - lastAutoSyncAt;

  if (!options.force && elapsed < SYNC_TTL_MS && lastAutoSyncAt > 0) {
    return { addedCount: 0, skippedCount: 0, purgedCount: 0, liveSuccess: false, sources: { devfolio: 0, unstop: 0, snapshot: 0 }, throttled: true };
  }
  if (options.force && elapsed < MANUAL_SYNC_COOLDOWN_MS && lastAutoSyncAt > 0) {
    return { addedCount: 0, skippedCount: 0, purgedCount: 0, liveSuccess: false, sources: { devfolio: 0, unstop: 0, snapshot: 0 }, throttled: true };
  }

  lastAutoSyncAt = now.getTime();
  const discovered = await discoverUpcomingHackathons(now);
  let addedCount = 0;
  let skippedCount = 0;
  let purgedCount = 0;

  if (isDatabaseConfigured()) {
    const { prisma } = await import('@/lib/prisma');
    purgedCount = await ensurePrismaSeededAndPurged(now);
    const existingRows = await prisma.hackathon.findMany({ where: hideLegacySamples, take: 500 });
    const existingRecords = existingRows.map(mapPrismaRow);

    const toCreate: DiscoveredHackathonCandidate[] = [];
    for (const candidate of discovered.items) {
      const dup = existingRecords.some(
        (existing) => existing.id === candidate.id || isDuplicateHackathon(existing, candidate),
      ) || toCreate.some(
        (queued) => queued.id === candidate.id || isDuplicateHackathon(queued, candidate),
      );
      if (dup) {
        skippedCount += 1;
      } else {
        toCreate.push(candidate);
      }
    }

    if (toCreate.length > 0) {
      await prisma.hackathon.createMany({
        data: toCreate.map((c) => ({
          id: c.id,
          title: c.title,
          organizer: c.organizer,
          level: c.level,
          mode: c.mode,
          scope: c.scope,
          city: c.city,
          state: c.state,
          venue: c.venue,
          registrationDeadline: c.registrationDeadline,
          eventStartDate: c.eventStartDate,
          eventEndDate: c.eventEndDate,
          teamMin: c.teamMin,
          teamMax: c.teamMax,
          prizePool: c.prizePool,
          tracks: c.tracks,
          url: c.url,
          description: c.description,
          notes: c.notes,
          moderationStatus: 'APPROVED',
          sourceKind: 'CURATED',
          urlCheckStatus: c.urlCheckStatus,
          submittedByName: '',
          reviewedAt: now,
        })),
        skipDuplicates: true,
      });
      addedCount = toCreate.length;
    }

    return {
      addedCount,
      skippedCount,
      purgedCount,
      liveSuccess: discovered.liveSuccess,
      sources: discovered.sources,
      throttled: false,
    };
  }

  const records = await readFileRecords(now);
  const newRecords: StoredHackathonRecord[] = [];
  for (const candidate of discovered.items) {
    const dup = records.some(
      (existing) => existing.id === candidate.id || isDuplicateHackathon(existing, candidate),
    ) || newRecords.some(
      (queued) => queued.id === candidate.id || isDuplicateHackathon(queued, candidate),
    );
    if (dup) {
      skippedCount += 1;
    } else {
      newRecords.push(toCuratedStoreRecord(candidate, now));
    }
  }

  if (newRecords.length > 0) {
    await writeFileRecords([...records, ...newRecords]);
    addedCount = newRecords.length;
  }

  return {
    addedCount,
    skippedCount,
    purgedCount,
    liveSuccess: discovered.liveSuccess,
    sources: discovered.sources,
    throttled: false,
  };
}

export async function listHackathonsForDashboard(isAdmin: boolean) {
  const now = new Date();

  if (isDatabaseConfigured()) {
    const { prisma } = await import('@/lib/prisma');
    const purgedCount = await ensurePrismaSeededAndPurged(now);
    const approvedRows = await prisma.hackathon.findMany({
      where: { moderationStatus: 'APPROVED', ...hideLegacySamples },
      orderBy: { registrationDeadline: 'asc' },
      take: 500,
    });
    const pendingRows = isAdmin
      ? await prisma.hackathon.findMany({
          where: { moderationStatus: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 200,
        })
      : [];

    return {
      hackathons: dedupeHackathons(approvedRows.map((row) => toPublicHackathonView(mapPrismaRow(row)))),
      pendingRequests: pendingRows.map(mapPrismaRow),
      purgedCount,
    };
  }

  const records = await readFileRecords(now);
  const approved = dedupeHackathons(
    records.filter((r) => r.moderationStatus === 'APPROVED').map((r) => toPublicHackathonView(r)),
  );
  const pendingRequests = isAdmin ? records.filter((r) => r.moderationStatus === 'PENDING') : [];
  return { hackathons: approved, pendingRequests, purgedCount: 0 };
}

export type SubmitHackathonResult =
  | { ok: true; record: StoredHackathonRecord }
  | { ok: false; code: 'DUPLICATE_HACKATHON' | 'DUPLICATE_REQUEST'; error: string };

export async function submitHackathonRequest(
  payload: ValidatedHackathonPayload,
  meta: {
    sourceKind: Exclude<HackathonSourceKind, 'CURATED'>;
    urlCheckStatus: string;
    submittedById?: string | null;
    submittedByEmail?: string | null;
  },
): Promise<SubmitHackathonResult> {
  const now = new Date();

  if (isDatabaseConfigured()) {
    const { prisma } = await import('@/lib/prisma');
    await ensurePrismaSeededAndPurged(now);

    // Lock by normalized title and URL identity in a stable order. Any two
    // submissions that the duplicate detector could consider equivalent share
    // at least one lock, preventing concurrent webhook retries from racing.
    return prisma.$transaction(async tx => {
      for (const key of hackathonRequestLockKeys(payload)) {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`hackathon-request:${key}`}, 0)) IS NOT NULL AS locked`;
      }

      const existingActive = await tx.hackathon.findMany({
        where: { moderationStatus: { in: ['APPROVED', 'PENDING'] }, ...hideLegacySamples },
        take: 500,
      });
      const duplicate = findDuplicateHackathon(existingActive.map(mapPrismaRow), payload);
      if (duplicate) {
        const isApproved = duplicate.moderationStatus === 'APPROVED';
        return {
          ok: false as const,
          code: isApproved ? 'DUPLICATE_HACKATHON' as const : 'DUPLICATE_REQUEST' as const,
          error: isApproved
            ? `"${duplicate.title}" is already verified and listed on the dashboard.`
            : `"${duplicate.title}" has already been submitted and is waiting for Admin verification.`,
        };
      }

      const created = await tx.hackathon.create({
        data: {
          title: payload.title,
          organizer: payload.organizer,
          level: payload.level,
          mode: payload.mode,
          scope: payload.scope,
          city: payload.city,
          state: payload.state,
          venue: payload.venue,
          registrationDeadline: payload.registrationDeadline,
          eventStartDate: payload.eventStartDate,
          eventEndDate: payload.eventEndDate,
          teamMin: payload.teamMin,
          teamMax: payload.teamMax,
          prizePool: payload.prizePool,
          tracks: payload.tracks,
          url: payload.url,
          description: payload.description,
          notes: payload.notes,
          moderationStatus: 'PENDING',
          sourceKind: meta.sourceKind,
          urlCheckStatus: meta.urlCheckStatus,
          submittedById: meta.submittedById ?? null,
          submittedByName:
            payload.submittedByName ||
            (meta.sourceKind === 'SYSTEM_REQUEST' ? 'Automated Feed' : 'JIIT Student'),
          submittedByEmail: meta.submittedByEmail ?? null,
        },
      });

      await tx.auditEvent.create({
        data: {
          actorId: meta.submittedById ?? null,
          action: `HACKATHON_REQUEST_${meta.sourceKind}`,
          entityType: 'Hackathon',
          entityId: created.id,
          metadata: { urlCheckStatus: meta.urlCheckStatus },
        },
      });

      return { ok: true as const, record: mapPrismaRow(created) };
    });
  }

  const records = await readFileRecords(now);
  const duplicate = findDuplicateHackathon(records, payload);
  if (duplicate) {
    const isApproved = duplicate.moderationStatus === 'APPROVED';
    return {
      ok: false,
      code: isApproved ? 'DUPLICATE_HACKATHON' : 'DUPLICATE_REQUEST',
      error: isApproved
        ? `"${duplicate.title}" is already verified and listed on the dashboard.`
        : `"${duplicate.title}" has already been submitted and is waiting for Admin verification.`,
    };
  }

  const created = createPendingHackathonRecord(payload, {
    sourceKind: meta.sourceKind,
    urlCheckStatus: meta.urlCheckStatus,
    submittedByEmail: meta.submittedByEmail,
    now,
  });
  await writeFileRecords([created, ...records]);
  return { ok: true, record: created };
}

export async function reviewOrUpdateHackathon(
  id: string,
  input: {
    action: 'APPROVE' | 'REJECT' | 'UPDATE';
    updates?: ValidatedHackathonPayload;
    urlCheckStatus?: string;
    rejectionReason?: string;
    adminId: string | null;
  },
) {
  const now = new Date();

  if (isDatabaseConfigured()) {
    const { prisma } = await import('@/lib/prisma');
    await ensurePrismaSeededAndPurged(now);
    const existing = await prisma.hackathon.findUnique({ where: { id } });
    if (!existing) {
      return { ok: false as const, code: 'NOT_FOUND', error: 'Hackathon entry was not found.' };
    }

    if (input.action === 'APPROVE') {
      const approvedRows = await prisma.hackathon.findMany({
        where: { moderationStatus: 'APPROVED', id: { not: id }, ...hideLegacySamples },
        take: 500,
      });
      const candidate = input.updates ? { ...mapPrismaRow(existing), ...input.updates } : mapPrismaRow(existing);
      const dup = findDuplicateHackathon(approvedRows.map(mapPrismaRow), candidate, id);
      if (dup) {
        return {
          ok: false as const,
          code: 'DUPLICATE_HACKATHON',
          error: `Cannot approve: "${dup.title}" is already listed on the dashboard.`,
        };
      }
    }

    const updated = await prisma.hackathon.update({
      where: { id },
      data: {
        ...(input.updates
          ? {
              title: input.updates.title,
              organizer: input.updates.organizer,
              level: input.updates.level,
              mode: input.updates.mode,
              scope: input.updates.scope,
              city: input.updates.city,
              state: input.updates.state,
              venue: input.updates.venue,
              registrationDeadline: input.updates.registrationDeadline,
              eventStartDate: input.updates.eventStartDate,
              eventEndDate: input.updates.eventEndDate,
              teamMin: input.updates.teamMin,
              teamMax: input.updates.teamMax,
              prizePool: input.updates.prizePool,
              tracks: input.updates.tracks,
              url: input.updates.url,
              description: input.updates.description,
              notes: input.updates.notes,
              ...(input.updates.submittedByName
                ? { submittedByName: input.updates.submittedByName }
                : {}),
            }
          : {}),
        ...(input.urlCheckStatus ? { urlCheckStatus: input.urlCheckStatus } : {}),
        ...(input.action === 'APPROVE'
          ? {
              moderationStatus: 'APPROVED',
              reviewedById: input.adminId,
              reviewedAt: now,
              rejectionReason: null,
            }
          : input.action === 'REJECT'
            ? {
                moderationStatus: 'REJECTED',
                reviewedById: input.adminId,
                reviewedAt: now,
                rejectionReason:
                  input.rejectionReason?.trim() || 'Rejected by admin during verification.',
              }
            : {}),
      },
    });

    await prisma.auditEvent.create({
      data: {
        actorId: input.adminId,
        action: `HACKATHON_ADMIN_${input.action}`,
        entityType: 'Hackathon',
        entityId: id,
      },
    });

    return { ok: true as const, record: mapPrismaRow(updated) };
  }

  const records = await readFileRecords(now);
  const result = applyAdminReviewAction(records, id, {
    action: input.action,
    updates: input.updates,
    urlCheckStatus: input.urlCheckStatus,
    rejectionReason: input.rejectionReason,
    now,
  });
  if (!result.ok) return result;
  await writeFileRecords(result.records);
  return { ok: true as const, record: result.record };
}

export async function removeHackathonByAdmin(id: string, adminId: string | null) {
  const now = new Date();

  if (isDatabaseConfigured()) {
    const { prisma } = await import('@/lib/prisma');
    await ensurePrismaSeededAndPurged(now);
    const existing = await prisma.hackathon.findUnique({ where: { id } });
    if (!existing) {
      return { ok: false as const, code: 'NOT_FOUND', error: 'Hackathon entry was not found.' };
    }
    await prisma.hackathon.delete({ where: { id } });
    await prisma.auditEvent.create({
      data: {
        actorId: adminId,
        action: 'HACKATHON_ADMIN_DELETE',
        entityType: 'Hackathon',
        entityId: id,
      },
    });
    return { ok: true as const };
  }

  const records = await readFileRecords(now);
  const result = deleteHackathonRecord(records, id);
  if (!result.ok) return result;
  await writeFileRecords(result.records);
  return { ok: true as const };
}
