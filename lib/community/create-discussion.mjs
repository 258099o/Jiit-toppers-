export async function createDiscussionWithinLimit(
  tx,
  { authorId, data, max = 5, windowMinutes = 15, now = new Date() },
) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`discussion-author:${authorId}`}, 0)) IS NOT NULL AS locked`;
  const since = new Date(now.getTime() - windowMinutes * 60_000);
  const recent = await tx.discussion.count({
    where: { authorId, createdAt: { gte: since } },
  });
  if (recent >= max) return null;
  return tx.discussion.create({
    data: { ...data, authorId },
    select: { id: true },
  });
}
