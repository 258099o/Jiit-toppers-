export async function createReplyWithinLimit(
  tx,
  { discussionId, authorId, body, parentId, max = 20, windowMinutes = 10, now = new Date() },
) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`discussion-reply-author:${authorId}`}, 0)) IS NOT NULL AS locked`;

  const since = new Date(now.getTime() - windowMinutes * 60_000);
  const recent = await tx.discussionReply.count({
    where: { authorId, createdAt: { gte: since } },
  });
  if (recent >= max) return null;

  const reply = await tx.discussionReply.create({
    data: { discussionId, authorId, body, ...(parentId ? { parentId } : {}) },
    select: { id: true },
  });
  await tx.discussion.update({
    where: { id: discussionId },
    data: { lastActivityAt: now },
  });
  return reply;
}
