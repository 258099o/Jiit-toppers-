export async function updateResumeVersion(
  tx,
  { userId, resumeId, data, select },
) {
  if (data.isPrimary === true) {
    // Share the same lock namespace as createResumeVersion so creates and
    // primary switches cannot leave multiple primary versions under concurrency.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`resume-version:${userId}`})) IS NOT NULL AS locked`;
  }
  const owned = await tx.resumeVersion.findFirst({
    where: { id: resumeId, userId },
    select: { id: true },
  });
  if (!owned) return null;
  if (data.isPrimary === true) {
    await tx.resumeVersion.updateMany({
      where: { userId, isPrimary: true },
      data: { isPrimary: false },
    });
  }
  return tx.resumeVersion.update({ where: { id: resumeId }, data, select });
}
