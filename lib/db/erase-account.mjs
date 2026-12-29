/**
 * Deletes a student and everything that names them. Private records go with the
 * account; posts and reviews stay without an author. What a foreign key cannot
 * reach is cleared here: the name and email typed on a hackathon request, and
 * questions kept with a rating of Topper's answer.
 */
export async function eraseAccount(prisma, userId) {
  await prisma.$transaction(async tx => {
    const { email } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    await tx.hackathon.updateMany({
      where: { OR: [{ submittedById: userId }, { submittedByEmail: { equals: email, mode: 'insensitive' } }] },
      data: { submittedByName: null, submittedByEmail: null },
    });
    await tx.auditEvent.deleteMany({ where: { actorId: userId, action: { startsWith: 'assistant.feedback.' } } });
    await tx.user.delete({ where: { id: userId }, select: { id: true } });
  });
}
