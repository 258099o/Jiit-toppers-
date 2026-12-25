import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient, ResourceType } from '@prisma/client';

test('resource submission idempotency is unique per account under concurrent inserts', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const prisma = new PrismaClient();
  const userIds = [];
  try {
    const [firstUser, secondUser] = await Promise.all([
      prisma.user.create({
        data: { email: `ci-${randomUUID()}@example.invalid`, name: 'CI idempotency test A' },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `ci-${randomUUID()}@example.invalid`, name: 'CI idempotency test B' },
        select: { id: true },
      }),
    ]);
    userIds.push(firstUser.id, secondUser.id);

    const idempotencyKey = randomUUID();
    const requestHash = 'a'.repeat(64);
    const input = {
      subjectName: 'CI idempotency test',
      semester: 1,
      category: ResourceType.NOTE,
      idempotencyKey,
      requestHash,
    };

    const attempts = await Promise.allSettled([
      prisma.resourceSubmission.create({ data: { ...input, uploaderId: firstUser.id } }),
      prisma.resourceSubmission.create({ data: { ...input, uploaderId: firstUser.id } }),
    ]);
    assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1);
    const rejected = attempts.find(result => result.status === 'rejected');
    assert.ok(rejected && rejected.status === 'rejected');
    assert.ok(
      rejected.reason instanceof Prisma.PrismaClientKnownRequestError
        && rejected.reason.code === 'P2002',
      'the concurrent duplicate must be rejected by the database unique constraint',
    );

    // The same key is intentionally valid for a different uploader.
    const secondAccountSubmission = await prisma.resourceSubmission.create({
      data: { ...input, uploaderId: secondUser.id },
    });
    assert.equal(secondAccountSubmission.idempotencyKey, idempotencyKey);

    const replay = await prisma.resourceSubmission.findUnique({
      where: {
        uploaderId_idempotencyKey: {
          uploaderId: firstUser.id,
          idempotencyKey,
        },
      },
    });
    assert.equal(replay?.requestHash, requestHash);

    const rlsState = await prisma.$queryRaw`
      SELECT relrowsecurity AS enabled
      FROM pg_class
      WHERE oid = '"ResourceSubmission"'::regclass
    `;
    assert.equal(rlsState[0]?.enabled, true, 'resource submissions must have RLS enabled');
  } finally {
    if (userIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  }
});

test('every Prisma application model table has row-level security enabled', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const prisma = new PrismaClient();
  const modelTables = [
    'User', 'AcademicTerm', 'StudentSubject', 'AcademicImport', 'GradeRecord',
    'AttendanceSnapshot', 'Campus', 'Branch', 'Curriculum', 'Subject',
    'CurriculumSubject', 'Resource', 'ResourceSubmission', 'ResourceReport',
    'Exam', 'Company', 'PlacementExperience', 'Announcement', 'CampusEvent',
    'Club', 'Opportunity', 'Discussion', 'DiscussionReply', 'DiscussionReport',
    'Notification', 'UserPreference', 'JobApplication', 'ResumeVersion',
    'AuditEvent', 'Hackathon', 'MessMenu', 'UserSyncItem', 'RoomShare',
    'TeacherCabin',
  ];

  try {
    const rows = await prisma.$queryRaw`
      SELECT c.relname AS table_name, c.relrowsecurity AS enabled
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname IN (${Prisma.join(modelTables)})
    `;
    const state = new Map(rows.map(row => [row.table_name, row.enabled]));
    assert.equal(state.size, modelTables.length, 'all Prisma model tables must exist in the migrated schema');
    const missing = modelTables.filter(table => state.get(table) !== true);
    assert.deepEqual(missing, [], 'every application model table must have RLS enabled');
  } finally {
    await prisma.$disconnect();
  }
});

test('per-account PostgreSQL advisory lock serializes concurrent quota checks', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const prisma = new PrismaClient();
  const lockKey = `resource-submission-quota-test:${randomUUID()}`;
  let releaseFirst;
  let firstHasLock;
  const releaseGate = new Promise(resolve => { releaseFirst = resolve; });
  const firstReady = new Promise(resolve => { firstHasLock = resolve; });
  let secondHasLock = false;

  try {
    const first = prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0)) IS NOT NULL AS locked`;
      firstHasLock();
      await releaseGate;
    });

    await firstReady;
    const second = prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0)) IS NOT NULL AS locked`;
      secondHasLock = true;
    });

    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(secondHasLock, false, 'second transaction must wait while the first holds the account lock');

    releaseFirst();
    await Promise.all([first, second]);
    assert.equal(secondHasLock, true, 'second transaction should proceed after the first commits');
  } finally {
    releaseFirst();
    await prisma.$disconnect();
  }
});
