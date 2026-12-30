import 'server-only';

import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { driveConfig } from '@/lib/server/vault-drive';

export const FILE_STATUSES = ['REVIEW', 'PUBLISHED', 'HIDDEN', 'MISSING'] as const;
export type FileStatus = (typeof FILE_STATUSES)[number];

export type DriveFolderRow = { id: string; name: string; autoPublish: boolean; syncing: boolean; unfinished: boolean; lastSyncAt: string | null; lastError: string | null; published: number; review: number };
export type DriveOverview = { configured: boolean; accounts: { id: string; email: string; needsReconnect: boolean; folders: DriveFolderRow[] }[]; counts: Record<FileStatus, number> };

const isLive = { missingAt: null };

export async function loadDriveOverview(): Promise<DriveOverview> {
  const [accounts, groups, missing] = await Promise.all([
    prisma.driveAccount.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, email: true, status: true, folders: { orderBy: { createdAt: 'asc' }, select: { id: true, name: true, autoPublish: true, runStartedAt: true, leaseUntil: true, lastSyncAt: true, lastError: true } } },
    }),
    prisma.driveFile.groupBy({ by: ['folderId', 'status'], where: isLive, _count: { _all: true } }),
    prisma.driveFile.count({ where: { missingAt: { not: null } } }),
  ]);
  const count = (folderId: string, status: string) => groups.find(group => group.folderId === folderId && group.status === status)?._count._all ?? 0;
  const total = (status: string) => groups.filter(group => group.status === status).reduce((sum, group) => sum + group._count._all, 0);
  const now = Date.now();
  return {
    configured: Boolean(driveConfig()),
    accounts: accounts.map(account => ({
      id: account.id, email: account.email, needsReconnect: account.status !== 'ACTIVE',
      folders: account.folders.map(folder => ({
        id: folder.id, name: folder.name, autoPublish: folder.autoPublish,
        syncing: Boolean(folder.leaseUntil && folder.leaseUntil.getTime() > now), unfinished: folder.runStartedAt !== null,
        lastSyncAt: folder.lastSyncAt?.toISOString() ?? null, lastError: folder.lastError,
        published: count(folder.id, 'PUBLISHED'), review: count(folder.id, 'REVIEW'),
      })),
    })),
    counts: { REVIEW: total('REVIEW'), PUBLISHED: total('PUBLISHED'), HIDDEN: total('HIDDEN'), MISSING: missing },
  };
}

export const FILE_PAGE = 30;
export type DriveFileRow = { id: string; title: string; path: string; folder: string; mimeType: string; campus: string | null; branches: string[]; semester: number | null; subject: string | null; code: string | null; kind: string; year: number | null; status: string; missing: boolean; edited: boolean };

export async function loadDriveFiles({ status, q, page }: { status: FileStatus; q: string; page: number }): Promise<{ files: DriveFileRow[]; page: number; pages: number; total: number }> {
  const where: Prisma.DriveFileWhereInput = {
    ...(status === 'MISSING' ? { missingAt: { not: null } } : { ...isLive, status }),
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { path: { contains: q, mode: 'insensitive' } }, { subject: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const total = await prisma.driveFile.count({ where });
  const pages = Math.max(1, Math.ceil(total / FILE_PAGE));
  const current = Math.min(page, pages);
  const rows = await prisma.driveFile.findMany({
    where, orderBy: [{ path: 'asc' }, { name: 'asc' }, { id: 'asc' }], skip: (current - 1) * FILE_PAGE, take: FILE_PAGE,
    select: { id: true, title: true, path: true, mimeType: true, campus: true, branches: true, semester: true, subject: true, code: true, kind: true, year: true, status: true, missingAt: true, edited: true, folder: { select: { name: true } } },
  });
  return { files: rows.map(({ folder, missingAt, ...row }) => ({ ...row, folder: folder.name, missing: missingAt !== null })), page: current, pages, total };
}
