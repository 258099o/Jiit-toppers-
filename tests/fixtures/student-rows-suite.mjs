import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import './site-modules.mjs';

/** What each role may do with each table. A new table fails the test below until it is added here and in docs/security-posture.md. */
const ALL = 'DELETE INSERT SELECT UPDATE';
const STUDENT_TABLES = {
  AcademicTerm: '', StudentSubject: '', AcademicImport: '', GradeRecord: '', AttendanceSnapshot: '',
  UserSyncItem: '', JobApplication: '', ResumeVersion: '',
  UserPreference: 'SELECT', RoomShare: 'SELECT', BatchTimetable: 'SELECT', VaultVote: 'SELECT', DiscussionVote: 'SELECT', Notification: 'INSERT',
};
const SITE_TABLES = {
  ...STUDENT_TABLES,
  ...Object.fromEntries([
    'User', 'Campus', 'Branch', 'Curriculum', 'CurriculumSubject', 'Subject', 'Resource', 'ResourceSubmission', 'ResourceReport',
    'Exam', 'Company', 'PlacementExperience', 'Announcement', 'CampusEvent', 'Club', 'Opportunity', 'Discussion', 'DiscussionReply',
    'DiscussionReport', 'Hackathon', 'MessMenu', 'TeacherCabin', 'DriveAccount', 'DriveFolder', 'DriveFile', 'VaultSubjectOpen', 'IdempotencyRecord',
  ].map(name => [name, ALL])),
  AuditEvent: 'DELETE INSERT SELECT',
  _prisma_migrations: '',
};

const delegate = table => table[0].toLowerCase() + table.slice(1);
const refused = /row-level security/;
const denied = /permission denied/;

/** One row in every private table, written by the database owner. */
async function fill(owner, userId, tag) {
  const term = await owner.academicTerm.create({ data: { userId, label: `Term ${tag}`, academicYear: 2026, semesterNumber: 3 } });
  const subject = await owner.studentSubject.create({ data: { userId, termId: term.id, code: 'CS301', name: 'Networks', credits: 4 } });
  const source = await owner.academicImport.create({ data: { userId, termId: term.id, kind: 'GRADE_CARD', originalName: 'grades.csv', mimeType: 'text/csv', sizeBytes: 10n } });
  const record = { userId, termId: term.id, studentSubjectId: subject.id, importId: source.id };
  const grade = await owner.gradeRecord.create({ data: { ...record, gradePoint: 9 } });
  const attendance = await owner.attendanceSnapshot.create({ data: { ...record, classesHeld: 10, classesAttended: 8 } });
  await owner.userPreference.create({ data: { userId } });
  await owner.userSyncItem.create({ data: { userId, key: 'jt-theme', value: tag, updatedAt: new Date(0) } });
  await owner.notification.create({ data: { userId, type: 'SYSTEM', title: tag } });
  await owner.jobApplication.create({ data: { userId, company: tag, role: 'Intern' } });
  await owner.resumeVersion.create({ data: { userId, title: tag, url: 'https://example.invalid/cv' } });
  await owner.roomShare.create({ data: { userId, campus: '62', slots: [] } });
  await owner.batchTimetable.create({ data: { userId, campus: '62', semester: 3, batch: 'B7', slots: [] } });
  await owner.vaultVote.create({ data: { userId, itemId: `item-${tag}` } });
  const post = await owner.discussion.create({ data: { title: `Privacy test ${tag}`, body: 'Temporary test discussion' } });
  await owner.discussionVote.create({ data: { userId, discussionId: post.id, value: 1 } });
  return { term, subject, source, grade, attendance, post };
}

/**
 * Checks the row rules on a real database through the site's own modules.
 * `limited`: sign in with a login that is only a member of jt_site, made for this run.
 * Otherwise the site connects as the database owner, as it does in production today.
 */
export function studentRowsSuite({ limited }) {
  const ownerUrl = process.env.DATABASE_URL;
  const login = `jt_test_${randomBytes(6).toString('hex')}`;
  const people = [];
  let owner, db, asStudent, studentDb, asha, bela, hers, his;

  const person = async (name, extra = {}) => {
    const user = await owner.user.create({ data: { email: `${name}-${randomUUID()}@example.invalid`, name, ...extra } });
    people.push(user.id);
    return user;
  };

  before(async () => {
    owner = new PrismaClient({ datasources: { db: { url: ownerUrl } } });
    const url = new URL(ownerUrl);
    if (limited) {
      const password = randomBytes(24).toString('hex');
      await owner.$executeRawUnsafe(`CREATE ROLE ${login} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '${password}'`);
      await owner.$executeRawUnsafe(`GRANT jt_site TO ${login}`);
      url.username = login;
      url.password = password;
    }
    // One connection for everything, so anything left behind by one student would reach the next.
    url.searchParams.set('connection_limit', '1');
    // lib/prisma.ts reuses this one. The refusals tested below would otherwise fill the log.
    db = globalThis.prisma = new PrismaClient({ datasources: { db: { url: url.href } } });
    ({ asStudent, studentDb } = await import('../../lib/db/as-student.ts'));
    [asha, bela] = [await person('asha'), await person('bela')];
    his = await fill(owner, asha.id, 'asha');
    hers = await fill(owner, bela.id, 'bela');
  });

  after(async () => {
    await db?.$disconnect();
    await owner.auditEvent.deleteMany({ where: { actorId: { in: people } } });
    await owner.discussion.deleteMany({ where: { id: { in: [his?.post.id, hers?.post.id].filter(Boolean) } } });
    await owner.user.deleteMany({ where: { id: { in: people } } });
    if (limited) await owner.$executeRawUnsafe(`DROP ROLE IF EXISTS ${login}`);
    await owner.$disconnect();
  });

  test('the site is connected as the role this run is about', async () => {
    const [me] = await db.$queryRaw`
      SELECT current_user::text AS name, rolsuper OR rolbypassrls AS bypasses, rolcreaterole OR rolcreatedb AS makes,
        pg_has_role(current_user, 'jt_student', 'MEMBER') AS student
      FROM pg_roles WHERE rolname = current_user`;
    assert.equal(me.student, true);
    assert.equal(me.bypasses, !limited);
    if (limited) assert.deepEqual({ name: me.name, makes: me.makes }, { name: login, makes: false });
    const roles = await owner.$queryRaw`SELECT rolname::text AS name, rolcanlogin OR rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb AS powers FROM pg_roles WHERE rolname IN ('jt_student', 'jt_site') ORDER BY 1`;
    assert.deepEqual(roles, [{ name: 'jt_site', powers: false }, { name: 'jt_student', powers: false }]);
  });

  test('every table is classified, and grants are exactly what the map says', async () => {
    const rows = await owner.$queryRaw`
      SELECT c.relname::text AS name, c.relrowsecurity AS secured, c.relforcerowsecurity AS forced, role.name AS role,
        COALESCE((SELECT string_agg(p, ' ' ORDER BY p) FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p WHERE has_table_privilege(role.name, c.oid, p)), '') AS allowed
      FROM pg_class c CROSS JOIN (VALUES ('jt_student'), ('jt_site')) AS role(name)
      WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm')`;
    const granted = role => Object.fromEntries(rows.filter(row => row.role === role).map(row => [row.name, row.allowed]).sort());
    const sorted = map => Object.fromEntries(Object.entries(map).sort());
    assert.deepEqual(granted('jt_site'), sorted(SITE_TABLES));
    assert.deepEqual(granted('jt_student'), sorted(Object.fromEntries(Object.keys(SITE_TABLES).map(name => [name, name in STUDENT_TABLES ? ALL : '']))));
    assert.deepEqual(rows.filter(row => !row.secured && row.name !== '_prisma_migrations'), []);
    assert.deepEqual(rows.filter(row => row.forced), [], 'moderation and cascades run as the owner');
  });

  test('a student reads, changes and deletes only their own rows, in every private table', async () => {
    for (const table of Object.keys(STUDENT_TABLES)) {
      const name = delegate(table);
      for (const [me, other] of [[asha, bela], [bela, asha]]) {
        const rows = await studentDb(me.id)[name].findMany();
        assert.ok(rows.length > 0, table);
        assert.ok(rows.every(row => row.userId === me.id), table);
        assert.equal(await studentDb(me.id)[name].count({ where: { userId: other.id } }), 0, table);
        // Rewriting the owner to itself is a change the database would count, if it could see the row.
        assert.deepEqual(await studentDb(me.id)[name].updateMany({ where: { userId: other.id }, data: { userId: other.id } }), { count: 0 }, table);
        assert.deepEqual(await studentDb(me.id)[name].deleteMany({ where: { userId: other.id } }), { count: 0 }, table);
      }
      assert.ok(await owner[name].count({ where: { userId: bela.id } }), table);
    }
  });

  test('a student cannot write a row as someone else, or hand one over', async () => {
    for (const table of Object.keys(STUDENT_TABLES)) {
      const name = delegate(table);
      const { id: _id, ...copy } = await owner[name].findFirst({ where: { userId: bela.id } });
      if (table === 'UserSyncItem') copy.key = 'jt-world';
      if (table === 'VaultVote') copy.itemId = 'planted';
      if (table === 'DiscussionVote') copy.discussionId = his.post.id;
      if (table === 'AcademicTerm') copy.semesterNumber = 8;
      if (table === 'StudentSubject') copy.code = 'EC999';
      await assert.rejects(studentDb(asha.id)[name].createMany({ data: [copy] }), refused, `${table} insert`);
      await assert.rejects(studentDb(asha.id)[name].updateMany({ data: { userId: bela.id } }), refused, `${table} hand-over`);
    }
  });

  test('a student cannot attach their records to another student’s', async () => {
    const mine = { userId: asha.id, termId: his.term.id, studentSubjectId: his.subject.id };
    const attempts = {
      'subject in her term': tx => tx.studentSubject.createMany({ data: [{ userId: asha.id, termId: hers.term.id, code: 'X1', name: 'X', credits: 1 }] }),
      'subject moved to her term': tx => tx.studentSubject.updateMany({ data: { termId: hers.term.id } }),
      'import in her term': tx => tx.academicImport.createMany({ data: [{ userId: asha.id, termId: hers.term.id, kind: 'ATTENDANCE', originalName: 'x', mimeType: 'text/csv', sizeBytes: 1n }] }),
      'grade for her subject': tx => tx.gradeRecord.updateMany({ data: { studentSubjectId: hers.subject.id } }),
      'grade in her term': tx => tx.gradeRecord.updateMany({ data: { termId: hers.term.id } }),
      'grade from her import': tx => tx.gradeRecord.updateMany({ data: { importId: hers.source.id } }),
      'attendance for her subject': tx => tx.attendanceSnapshot.createMany({ data: [{ ...mine, termId: hers.term.id, studentSubjectId: hers.subject.id, classesHeld: 1, classesAttended: 1 }] }),
      'attendance from her import': tx => tx.attendanceSnapshot.updateMany({ data: { importId: hers.source.id } }),
    };
    for (const [what, attempt] of Object.entries(attempts)) await assert.rejects(asStudent(asha.id, attempt), refused, what);
    // Through a relation, her subject is simply not there.
    await assert.rejects(studentDb(asha.id).academicTerm.update({ where: { id: his.term.id }, data: { subjects: { connect: { id: hers.subject.id } } } }));
    assert.equal((await owner.studentSubject.findUnique({ where: { id: hers.subject.id } })).userId, bela.id);
  });

  test('relations never lead to another student’s rows', async () => {
    // A row that points across students, as only the owner could make, still shows nothing of hers.
    const crossed = await owner.academicImport.create({ data: { userId: asha.id, termId: hers.term.id, kind: 'ATTENDANCE', originalName: 'crossed', mimeType: 'text/csv', sizeBytes: 1n } });
    const seen = await studentDb(asha.id).academicImport.findUnique({ where: { id: crossed.id }, include: { term: true } });
    assert.equal(seen.term, null);
    const terms = await studentDb(asha.id).academicTerm.findMany({ include: { subjects: true, gradeRecords: true, attendanceSnapshots: true, imports: true } });
    for (const term of terms) for (const row of [term, ...term.subjects, ...term.gradeRecords, ...term.attendanceSnapshots, ...term.imports]) assert.equal(row.userId, asha.id);
    await owner.academicImport.delete({ where: { id: crossed.id } });
    // Accounts are out of reach, from either side of the relation.
    await assert.rejects(studentDb(asha.id).academicTerm.findMany({ include: { user: true } }), denied);
    await assert.rejects(studentDb(asha.id).user.findMany(), denied);
    await assert.rejects(studentDb(asha.id).driveAccount.findMany(), denied);
    await assert.rejects(studentDb(asha.id).idempotencyRecord.findMany(), denied);
    await assert.rejects(studentDb(asha.id).auditEvent.findMany(), denied);
  });

  test('with no student named there is nothing', async () => {
    await assert.rejects(async () => studentDb('').academicTerm.findMany(), /student id is required/);
    await assert.rejects(asStudent('', tx => tx.academicTerm.count()), /student id is required/);
    for (const table of Object.keys(STUDENT_TABLES)) {
      const rows = await db.$transaction(async tx => {
        await tx.$executeRaw`SELECT set_config('role', 'jt_student', true)`;
        return tx[delegate(table)].findMany();
      });
      assert.deepEqual(rows, [], table);
    }
    if (!limited) return;
    // Forgetting to switch is refused outright for the limited login.
    for (const [table, allowed] of Object.entries(STUDENT_TABLES)) {
      if (!allowed.includes('SELECT')) await assert.rejects(db[delegate(table)].findMany(), denied, table);
      await assert.rejects(db[delegate(table)].deleteMany(), denied, table);
      await assert.rejects(db[delegate(table)].updateMany({ data: { userId: asha.id } }), denied, table);
    }
    await assert.rejects(db.user.findMany({ include: { academicTerms: true } }), denied);
    await assert.rejects(db.$executeRaw`SET ROLE jt_nobody`);
  });

  test('students sharing one connection never mix, and nothing is left on it', async () => {
    const clean = async () => {
      const [state] = await db.$queryRaw`SELECT current_user = session_user AS self, COALESCE(current_setting('app.current_user_id', true), '') AS student, pg_backend_pid() AS pid`;
      assert.deepEqual({ self: state.self, student: state.student }, { self: true, student: '' });
      return state.pid;
    };
    const pid = await clean();
    await Promise.all(Array.from({ length: 30 }, async (_, index) => {
      const me = index % 2 ? asha : bela;
      const rows = await (index % 3 ? studentDb(me.id).jobApplication.findMany() : asStudent(me.id, tx => tx.jobApplication.findMany(), { timeout: 20_000 }));
      assert.deepEqual([...new Set(rows.map(row => row.userId))], [me.id]);
    }));
    assert.equal(await clean(), pid);
    // A group that fails half way saves nothing and leaves nothing behind.
    await assert.rejects(asStudent(asha.id, async tx => {
      await tx.resumeVersion.create({ data: { userId: asha.id, title: 'half', url: 'https://example.invalid/half' } });
      throw new Error('stopped');
    }), /stopped/);
    assert.equal(await owner.resumeVersion.count({ where: { title: 'half', userId: asha.id } }), 0);
    assert.equal(await clean(), pid);
  });

  test('normal use works: records, sync and imported grades', async () => {
    const me = await person('normal');
    const mine = studentDb(me.id);
    const term = await mine.academicTerm.create({ data: { userId: me.id, label: 'Now', academicYear: 2026, semesterNumber: 5 } });
    await mine.studentSubject.createMany({ data: Array.from({ length: 40 }, (_, index) => ({ userId: me.id, termId: term.id, code: `S${index}`, name: `Subject ${index}`, credits: 3 })) });
    const subjects = await mine.studentSubject.findMany();

    const { saveGrades } = await import('../../lib/db/save-grades.mjs');
    const grades = gradePoint => subjects.map(subject => ({ studentSubjectId: subject.id, gradePoint, source: 'CSV_IMPORT' }));
    await asStudent(me.id, tx => saveGrades(tx, { userId: me.id, termId: term.id }, grades(7).slice(0, 10)));
    const first = await mine.gradeRecord.findMany({ orderBy: { id: 'asc' } });
    let queries = 0;
    await asStudent(me.id, tx => {
      const counted = new Proxy(tx, { get: (target, key) => (key === 'gradeRecord' ? new Proxy(target.gradeRecord, { get: (model, method) => (...args) => { queries += 1; return model[method](...args); } }) : target[key]) });
      return saveGrades(counted, { userId: me.id, termId: term.id }, grades(9));
    });
    assert.equal(queries, 3);
    const second = await mine.gradeRecord.findMany({ orderBy: { id: 'asc' } });
    assert.equal(second.length, 40);
    assert.ok(second.every(row => Number(row.gradePoint) === 9));
    for (const row of first) assert.deepEqual(second.find(({ id }) => id === row.id)?.createdAt, row.createdAt);

    const { REMOVED, saveSyncItems } = await import('../../lib/db/sync-items.mjs');
    const save = items => asStudent(me.id, tx => saveSyncItems(tx, me.id, items));
    const stored = async () => Object.fromEntries((await mine.userSyncItem.findMany()).map(row => [row.key, [row.value, row.updatedAt.getTime()]]));
    await save([{ key: 'jt-theme', value: 'dark', updatedAt: 2000 }, { key: 'jt-world', value: '{"a":"é😀"}', updatedAt: 1000 }]);
    // An older edit loses, a newer one wins, and a removed item is remembered as removed.
    await save([{ key: 'jt-theme', value: 'old', updatedAt: 1500 }, { key: 'jt-world', value: null, updatedAt: 3000 }]);
    assert.deepEqual(await stored(), { 'jt-theme': ['dark', 2000], 'jt-world': [REMOVED, 3000] });
    await save([{ key: 'jt-theme', value: 'a\u0000b\ud83d', updatedAt: 4000 }, { key: 'jt-theme', value: 'earlier', updatedAt: 3500 }]);
    assert.deepEqual((await stored())['jt-theme'], ['ab\ufffd', 4000]);
    await save([]);
    await assert.rejects(asStudent(asha.id, tx => saveSyncItems(tx, bela.id, [{ key: 'jt-theme', value: 'planted', updatedAt: Date.now() }])), refused);

    // Deleting a term takes its records along.
    await mine.academicTerm.delete({ where: { id: term.id } });
    assert.equal(await mine.gradeRecord.count(), 0);
  });

  test('a first visit makes one account, even when several requests arrive together', async () => {
    const { upsertAppUser } = await import('../../lib/auth/current-user.ts');
    const identity = { id: randomUUID(), email: `First-${randomUUID()}@example.invalid`, emailVerified: true, name: null };
    const results = await Promise.all(Array.from({ length: 5 }, () => upsertAppUser(identity)));
    assert.ok(results.every(result => result.ok), JSON.stringify(results[0]));
    assert.equal(new Set(results.map(result => result.user.id)).size, 1);
    people.push(results[0].user.id);
    const named = await upsertAppUser({ ...identity, name: 'First', email: `moved-${identity.email}` });
    assert.equal(named.user.name, 'First');
  });

  test('admin, moderator, community and background work run', async () => {
    const { audit, notify } = await import('../../lib/server/notify.ts');
    const { broadcastAnnouncement } = await import('../../lib/server/admin-content.ts');
    const admin = await person('admin', { role: 'ADMIN' });

    await db.$transaction(async tx => {
      await tx.user.update({ where: { id: asha.id }, data: { role: 'MODERATOR' }, select: { id: true } });
      await tx.auditEvent.create({ data: { actorId: admin.id, action: 'ROLE_CHANGED', entityType: 'user', entityId: asha.id } });
    });
    await audit(admin.id, 'TESTED', 'User', asha.id);
    assert.equal(await db.auditEvent.count({ where: { actorId: admin.id } }), 2);

    const resource = await db.resource.create({ data: { title: 'Notes', type: 'NOTE', uploaderId: asha.id } });
    await db.resourceReport.create({ data: { resourceId: resource.id, reporterId: bela.id, reason: 'Wrong file' } });
    await db.resource.update({ where: { id: resource.id }, data: { status: 'APPROVED', reviewerId: admin.id } });
    await db.resource.delete({ where: { id: resource.id } });
    assert.equal(await db.resourceReport.count({ where: { resourceId: resource.id } }), 0);

    // Sent to a student who wants it, not to one who turned it off, and readable only by them.
    await notify({ userId: bela.id, type: 'REPLY', title: 'A reply' });
    await studentDb(asha.id).userPreference.update({ where: { userId: asha.id }, data: { notifyReplies: false, notifyAnnouncements: false } });
    await notify({ userId: asha.id, type: 'REPLY', title: 'Not wanted' });
    // Other tests share this database: their notices reach these students too, and an account
    // they delete mid-send makes the whole send fail (it is best effort), so it is tried again.
    const notice = `Holiday ${randomUUID()}`;
    for (let tries = 0; tries < 10 && !(await owner.notification.count({ where: { body: notice } })); tries += 1) await broadcastAnnouncement('test', notice);
    const titles = async user => (await studentDb(user.id).notification.findMany({ where: { OR: [{ type: 'REPLY' }, { body: notice }] } })).map(row => row.title).sort();
    assert.deepEqual(await titles(bela), ['A reply', 'New campus announcement']);
    assert.deepEqual(await titles(asha), []);
    if (limited) await assert.rejects(db.notification.findMany(), denied);

    // Reads that cross students on purpose.
    assert.equal(await db.batchTimetable.count({ where: { userId: { in: [asha.id, bela.id] } } }), 2);
    assert.equal(await db.roomShare.count({ where: { userId: { in: [asha.id, bela.id] } } }), 2);
    assert.equal(await db.vaultVote.count({ where: { userId: { in: [asha.id, bela.id] } } }), 2);

    // The Drive and hackathon jobs, and retry protection.
    const drive = await db.driveAccount.create({ data: { email: `${randomUUID()}@example.invalid`, token: 'encrypted', folders: { create: { driveId: randomUUID(), name: 'Folder' } } }, include: { folders: true } });
    await db.driveFile.createMany({ data: [{ folderId: drive.folders[0].id, driveId: randomUUID(), name: 'a', title: 'a', mimeType: 'application/pdf', path: '/' }] });
    await db.driveFolder.update({ where: { id: drive.folders[0].id }, data: { lastSyncAt: new Date() } });
    await db.driveAccount.delete({ where: { id: drive.id } });
    const { withIdempotency } = await import('../../lib/http/idempotency.ts');
    const { NextRequest, NextResponse } = await import('next/server.js');
    let runs = 0;
    const key = randomUUID();
    const attempt = () => withIdempotency(new NextRequest('https://example.invalid/api/x', { method: 'POST', body: '{}', headers: { 'idempotency-key': key } }), asha.id, async () => { runs += 1; return NextResponse.json({ ok: true }); });
    assert.deepEqual(await (await attempt()).json(), { ok: true });
    assert.equal((await attempt()).headers.get('X-Idempotent-Replay'), 'true');
    assert.equal(runs, 1);

    if (!limited) return;
    await assert.rejects(db.auditEvent.updateMany({ data: { action: 'HIDDEN' } }), denied);
    assert.deepEqual(await db.auditEvent.deleteMany({ where: { actorId: admin.id } }), { count: 0 });
    await assert.rejects(db.$executeRaw`ALTER TABLE "User" DISABLE ROW LEVEL SECURITY`, /must be owner/);
    await assert.rejects(db.$executeRaw`CREATE TABLE planted (id int)`, denied);
    await assert.rejects(db.$queryRaw`SELECT * FROM "_prisma_migrations"`, denied);
  });

  test('erasing an account leaves nothing that names the student', async () => {
    const { eraseAccount } = await import('../../lib/db/erase-account.mjs');
    const gone = await person('gone');
    const question = `private ${randomUUID()}`;
    await fill(owner, gone.id, 'gone');
    const post = await owner.discussion.create({ data: { title: 'Question', body: 'Text', authorId: gone.id, replies: { create: { body: 'Reply', authorId: gone.id } } } });
    const event = { organizer: 'x', level: 'x', mode: 'x', scope: 'x', city: 'x', state: 'x', venue: 'x', registrationDeadline: '2026-01-01', eventStartDate: '2026-01-01', eventEndDate: '2026-01-01', teamMin: 1, teamMax: 2, prizePool: '', url: 'https://example.invalid', description: 'x' };
    const requests = [
      await owner.hackathon.create({ data: { ...event, title: 'Signed in', submittedById: gone.id, submittedByName: 'Gone', submittedByEmail: 'typed@example.invalid' } }),
      await owner.hackathon.create({ data: { ...event, title: 'By email', submittedByName: 'Gone', submittedByEmail: gone.email.toUpperCase() } }),
      await owner.hackathon.create({ data: { ...event, title: 'Someone else', submittedByName: 'Bela', submittedByEmail: bela.email } }),
    ];
    await owner.auditEvent.createMany({ data: [
      { actorId: gone.id, action: 'assistant.feedback.down', entityType: 'assistant', entityId: 'server', metadata: { question } },
      { actorId: bela.id, action: 'assistant.feedback.up', entityType: 'assistant', entityId: 'server', metadata: { question: 'hers' } },
      { actorId: gone.id, action: 'KEPT', entityType: 'User', entityId: post.id },
    ] });

    await eraseAccount(db, gone.id);

    assert.equal(await owner.user.count({ where: { id: gone.id } }), 0);
    for (const table of Object.keys(STUDENT_TABLES)) assert.equal(await owner[delegate(table)].count({ where: { userId: gone.id } }), 0, table);
    const kept = await owner.discussion.findUnique({ where: { id: post.id }, include: { replies: true } });
    assert.equal(kept.authorId, null);
    assert.equal(kept.replies[0].authorId, null);
    const left = await owner.hackathon.findMany({ where: { id: { in: requests.map(row => row.id) } }, orderBy: { title: 'asc' }, select: { submittedById: true, submittedByName: true, submittedByEmail: true } });
    const blank = { submittedById: null, submittedByName: null, submittedByEmail: null };
    assert.deepEqual(left, [blank, blank, { submittedById: null, submittedByName: 'Bela', submittedByEmail: bela.email }]);
    assert.deepEqual(await owner.auditEvent.findMany({ where: { entityId: post.id }, select: { actorId: true, action: true } }), [{ actorId: null, action: 'KEPT' }]);
    assert.equal(await owner.auditEvent.count({ where: { actorId: bela.id } }), 1);
    assert.equal((await owner.auditEvent.findMany({ where: { action: 'assistant.feedback.down' } })).some(row => row.metadata.question === question), false);
    await assert.rejects(eraseAccount(db, gone.id));

    await owner.hackathon.deleteMany({ where: { id: { in: requests.map(row => row.id) } } });
    await owner.discussion.delete({ where: { id: post.id } });
    await owner.auditEvent.deleteMany({ where: { entityId: post.id } });
  });
}
