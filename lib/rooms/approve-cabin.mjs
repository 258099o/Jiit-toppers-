/**
 * Atomically make one teacher-cabin suggestion the current approved value.
 * The transaction-scoped advisory lock serializes competing moderator approvals
 * for the same campus/teacher pair across server instances.
 */
export async function approveTeacherCabin(tx, { id, campus, teacherKey, reviewerId, reviewedAt = new Date() }) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`teacher-cabin:${campus}:${teacherKey}`})) IS NOT NULL AS locked`;

  const row = await tx.teacherCabin.update({
    where: { id },
    data: { status: 'APPROVED', reviewedAt, reviewedById: reviewerId },
    select: { campus: true, teacherKey: true },
  });

  await tx.teacherCabin.updateMany({
    where: { campus: row.campus, teacherKey: row.teacherKey, status: 'APPROVED', id: { not: id } },
    data: { status: 'REMOVED' },
  });

  return row;
}
