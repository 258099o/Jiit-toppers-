/** Creates a community interview experience with serialized per-student limits and company deduplication. */
export async function createPlacementExperience(tx, { authorId, company, experience, now = new Date(), maxPerHour = 3 }) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`placement-experience-author:${authorId}`})) IS NOT NULL AS locked`;
  const since = new Date(now.getTime() - 60 * 60_000);
  const recentCount = await tx.placementExperience.count({
    where: { authorId, createdAt: { gte: since } },
  });
  if (recentCount >= maxPerHour) return { kind: 'limited' };

  const normalizedCompany = company.trim().toLocaleLowerCase('en-US');
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`placement-company:${normalizedCompany}`})) IS NOT NULL AS locked`;
  const existing = await tx.company.findFirst({
    where: { name: { equals: company, mode: 'insensitive' } },
    select: { id: true },
  });
  const companyId = existing?.id ?? (await tx.company.create({
    data: { name: company, trust: 'COMMUNITY' },
    select: { id: true },
  })).id;

  const created = await tx.placementExperience.create({
    data: { ...experience, companyId, authorId, trust: 'COMMUNITY', isApproved: false },
    select: { id: true },
  });
  return { kind: 'created', experience: created };
}
