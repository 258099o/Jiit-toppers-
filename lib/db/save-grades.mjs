/**
 * Saves a term's grades, replacing the ones already there, in three queries however
 * many rows there are. Replaced rows keep their id and creation time.
 * `tx` must already be acting as this student.
 */
export async function saveGrades(tx, { userId, termId }, grades) {
  const where = { userId, termId, studentSubjectId: { in: grades.map(grade => grade.studentSubjectId) } };
  const existing = await tx.gradeRecord.findMany({ where, select: { id: true, createdAt: true, studentSubjectId: true } });
  const kept = new Map(existing.map(({ studentSubjectId, ...row }) => [studentSubjectId, row]));
  if (existing.length) await tx.gradeRecord.deleteMany({ where: { userId, id: { in: existing.map(row => row.id) } } });
  await tx.gradeRecord.createMany({ data: grades.map(grade => ({ ...grade, ...kept.get(grade.studentSubjectId), userId, termId })) });
}
