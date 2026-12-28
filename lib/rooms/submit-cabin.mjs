/**
 * Enforce the per-student pending cabin suggestion quota across server instances.
 * The transaction-scoped lock serializes count-and-upsert for one submitter.
 */
export async function submitTeacherCabin(tx, {
  submittedById,
  campus,
  teacherKey,
  teacherName,
  cabin,
  showCredit,
  maxPending = 20,
}) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`teacher-cabin-pending:${submittedById}`})) IS NOT NULL AS locked`;

  const pending = await tx.teacherCabin.count({
    where: { submittedById, status: 'PENDING' },
  });
  if (pending >= maxPending) return false;

  await tx.teacherCabin.upsert({
    where: { submittedById_campus_teacherKey: { submittedById, campus, teacherKey } },
    create: { submittedById, campus, teacherKey, teacherName, cabin, showCredit },
    update: { teacherName, cabin, showCredit, status: 'PENDING', reviewedAt: null, reviewedById: null },
  });
  return true;
}
