export async function createWithinUserQuota(
  tx,
  { lockKey, count, limit, create },
) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0)) IS NOT NULL AS locked`;
  const existing = await count();
  if (existing >= limit) return null;
  return create();
}
