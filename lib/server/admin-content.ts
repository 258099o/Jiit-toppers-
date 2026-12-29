import 'server-only';

import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { ADMIN_CONTENT_SCHEMAS } from '@/lib/validation/platform.mjs';
import { isAboutSubject, subjectCards } from '@/lib/vault/query.mjs';

export type ContentKind = keyof typeof ADMIN_CONTENT_SCHEMAS;
export const CONTENT_KINDS = Object.keys(ADMIN_CONTENT_SCHEMAS) as ContentKind[];

export function isContentKind(value: string): value is ContentKind {
  return (CONTENT_KINDS as string[]).includes(value);
}

type Input = Record<string, unknown> & { status?: string; sourceUrl?: string | null };

/** Adds server-controlled fields: verification timestamps and publish dates are never client-supplied. */
function withServerFields(kind: ContentKind, data: Input, actorId: string, creating: boolean) {
  const now = new Date();
  const out: Record<string, unknown> = { ...data };
  if ('sourceUrl' in data && data.sourceUrl) out.sourceCheckedAt = now;
  if (kind === 'announcements' && data.status === 'PUBLISHED') out.publishedAt = now;
  if (kind === 'opportunities') {
    out.sourceCheckedAt = now;
    if (creating) out.createdById = actorId;
  }
  return out;
}

export async function createContent(kind: ContentKind, data: Input, actorId: string) {
  const payload = withServerFields(kind, data, actorId, true);
  switch (kind) {
    case 'announcements': return prisma.announcement.create({ data: payload as Prisma.AnnouncementCreateInput, select: { id: true } });
    case 'events': return prisma.campusEvent.create({ data: payload as Prisma.CampusEventCreateInput, select: { id: true } });
    case 'clubs': return prisma.club.create({ data: payload as Prisma.ClubCreateInput, select: { id: true } });
    case 'opportunities': return prisma.opportunity.create({ data: payload as Prisma.OpportunityCreateInput, select: { id: true } });
    case 'exams': return prisma.exam.create({ data: payload as Prisma.ExamCreateInput, select: { id: true } });
  }
}

export async function updateContent(kind: ContentKind, id: string, data: Input, actorId: string) {
  const payload = withServerFields(kind, data, actorId, false);
  if (kind === 'announcements' && data.status === 'PUBLISHED') {
    // Keep the original publish date when an already-published announcement is edited.
    const current = await prisma.announcement.findUnique({ where: { id }, select: { publishedAt: true } });
    if (current?.publishedAt) payload.publishedAt = current.publishedAt;
  }
  switch (kind) {
    case 'announcements': return prisma.announcement.update({ where: { id }, data: payload, select: { id: true } });
    case 'events': return prisma.campusEvent.update({ where: { id }, data: payload, select: { id: true } });
    case 'clubs': return prisma.club.update({ where: { id }, data: payload, select: { id: true } });
    case 'opportunities': return prisma.opportunity.update({ where: { id }, data: payload, select: { id: true } });
    case 'exams': return prisma.exam.update({ where: { id }, data: payload, select: { id: true } });
  }
}

export async function deleteContent(kind: ContentKind, id: string) {
  switch (kind) {
    case 'announcements': return prisma.announcement.delete({ where: { id }, select: { id: true } });
    case 'events': return prisma.campusEvent.delete({ where: { id }, select: { id: true } });
    case 'clubs': return prisma.club.delete({ where: { id }, select: { id: true } });
    case 'opportunities': return prisma.opportunity.delete({ where: { id }, select: { id: true } });
    case 'exams': return prisma.exam.delete({ where: { id }, select: { id: true } });
  }
}

/** The students who take a subject, going by the semester and branch on their profile. Everyone when it is not a subject we know. */
async function studentsOf(subjectLabel: string | null): Promise<{ where: Prisma.UserWhereInput; slug: string | null }> {
  const subject = subjectLabel ? subjectCards((await loadVaultIndex()).items).find(card => isAboutSubject(subjectLabel, card)) : undefined;
  if (!subject?.semesters.length) return { where: {}, slug: null };
  return {
    where: { currentSemester: { in: subject.semesters }, ...(subject.branches.length ? { OR: [{ branchId: null }, { branch: { code: { in: subject.branches } } }] } : {}) },
    slug: subject.slug,
  };
}

/** Tells students who have not opted out about a published notice (bounded). One about a subject goes to those who take it. */
export async function broadcastAnnouncement(id: string, title: string, subjectLabel: string | null = null) {
  try {
    const { where, slug } = await studentsOf(subjectLabel);
    const optedOut = await prisma.userPreference.findMany({ where: { notifyAnnouncements: false }, take: 2_000, select: { userId: true } });
    const exclude = optedOut.map(row => row.userId);
    const users = await prisma.user.findMany({ where: { ...where, ...(exclude.length ? { id: { notIn: exclude } } : {}) }, select: { id: true }, take: 5_000 });
    if (!users.length) return;
    await prisma.notification.createMany({
      data: users.map(user => ({ userId: user.id, type: 'ANNOUNCEMENT' as const, title: slug ? `Notice for ${subjectLabel}`.slice(0, 160) : 'New campus announcement', body: title.slice(0, 280), href: slug ? `/vault/subject/${slug}` : `/campus#announcement-${id}` })),
    });
  } catch {
    // Best effort.
  }
}
