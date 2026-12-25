import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient, ResourceType } from '@prisma/client';

test('resource submission idempotency keys are unique per account', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const prisma = new PrismaClient();
  let userId;
  try {
    const user = await prisma.user.create({
      data: { email: `ci-${randomUUID()}@example.invalid`, name: 'CI integration test' },
      select: { id: true },
    });
    userId = user.id;

    const idempotencyKey = randomUUID();
    const requestHash = 'a'.repeat(64);
    const input = {
      uploaderId: user.id,
      subjectName: 'CI idempotency test',
      semester: 1,
      category: ResourceType.NOTE,
      idempotencyKey,
      requestHash,
    };

    const created = await prisma.resourceSubmission.create({ data: input });
    assert.equal(created.idempotencyKey, idempotencyKey);

    await assert.rejects(
      prisma.resourceSubmission.create({ data: input }),
      error => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002',
    );

    const replay = await prisma.resourceSubmission.findUnique({
      where: { uploaderId_idempotencyKey: { uploaderId: user.id, idempotencyKey } },
    });
    assert.equal(replay?.requestHash, requestHash);
  } finally {
    if (userId) await prisma.user.delete({ where: { id: userId } });
    await prisma.$disconnect();
  }
});
