export async function createCommunityReportWithinLimit(
  tx,
  { reporterId, targetType, targetId, reason, max = 10, windowMinutes = 60, now = new Date() },
) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`community-report:${reporterId}`}, 0)) IS NOT NULL AS locked`;

  const target = targetType === 'DISCUSSION' ? { discussionId: targetId } : { replyId: targetId };
  const exists = targetType === 'DISCUSSION'
    ? await tx.discussion.findUnique({ where: { id: targetId }, select: { id: true } })
    : await tx.discussionReply.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!exists) return { kind: 'missing' };

  const duplicate = await tx.discussionReport.findFirst({
    where: { ...target, reporterId, resolvedAt: null },
    select: { id: true },
  });
  if (duplicate) return { kind: 'duplicate' };

  const since = new Date(now.getTime() - windowMinutes * 60_000);
  const recent = await tx.discussionReport.count({ where: { reporterId, createdAt: { gte: since } } });
  if (recent >= max) return { kind: 'limited' };

  const report = await tx.discussionReport.create({
    data: { ...target, reporterId, reason },
    select: { id: true },
  });
  return { kind: 'created', report };
}
