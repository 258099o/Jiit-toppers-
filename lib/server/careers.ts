import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';

/** Approved experiences only. Author names are shown, never emails. */
export async function loadApprovedExperiences(query?: string) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await prisma.placementExperience.findMany({
      where: {
        isApproved: true,
        ...(query ? { OR: [{ title: { contains: query, mode: 'insensitive' } }, { company: { name: { contains: query, mode: 'insensitive' } } }, { role: { contains: query, mode: 'insensitive' } }] } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: { id: true, title: true, content: true, role: true, year: true, outcome: true, createdAt: true, company: { select: { name: true } }, author: { select: { id: true, name: true } } },
    });
  } catch {
    return null;
  }
}

/** Published opportunities whose deadline has not passed (or that have none). */
export async function loadOpportunities() {
  if (!isDatabaseConfigured()) return null;
  try {
    return await prisma.opportunity.findMany({
      where: { status: 'PUBLISHED', OR: [{ deadline: null }, { deadline: { gte: new Date(Date.now() - 86_400_000) } }] },
      orderBy: [{ deadline: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 50,
      select: { id: true, title: true, company: true, kind: true, description: true, eligibility: true, location: true, deadline: true, applyUrl: true, sourceLabel: true, sourceUrl: true, sourceCheckedAt: true, trust: true },
    });
  } catch {
    return null;
  }
}
