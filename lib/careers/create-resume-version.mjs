/** Serializes per-user resume quotas and primary-version changes inside the caller's transaction. */
export async function createResumeVersion(tx, { userId, data, select, maxResumes = 30 }) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`resume-version:${userId}`})) IS NOT NULL AS locked`;

  const count = await tx.resumeVersion.count({ where: { userId } });
  if (count >= maxResumes) return null;

  const isPrimary = data.isPrimary || count === 0;
  if (isPrimary) {
    await tx.resumeVersion.updateMany({
      where: { userId, isPrimary: true },
      data: { isPrimary: false },
    });
  }

  return tx.resumeVersion.create({
    data: { ...data, isPrimary, userId },
    select,
  });
}
