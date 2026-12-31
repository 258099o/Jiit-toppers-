import { expect } from '@playwright/test';
import { db, signIn, test } from './helpers.mjs';

const PRIVATE = ['AcademicTerm', 'StudentSubject', 'AcademicImport', 'GradeRecord', 'AttendanceSnapshot', 'UserPreference', 'UserSyncItem', 'Notification', 'JobApplication', 'ResumeVersion', 'RoomShare', 'BatchTimetable', 'VaultVote', 'DiscussionVote'];
const as = (userId, work) => db.$transaction(async tx => {
  await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true), set_config('role', 'jt_student', true)`;
  return work(tx);
});

test('the database itself keeps one student out of another’s records', async ({ page, browser }, info) => {
  const people = ['asha', 'bela'].map(name => `rows-${name}-${info.project.name}@mail.jiit.ac.in`);
  await db.user.deleteMany({ where: { email: { in: people } } });
  await signIn(page, people[0]);
  const other = await browser.newContext();
  const second = await other.newPage();
  await signIn(second, people[1]);
  const [asha, bela] = await Promise.all(people.map(email => db.user.findUniqueOrThrow({ where: { email } })));

  // Records made through the site, by the student they belong to.
  const post = (who, url, data) => who.request.post(url, { headers: { origin: new URL(page.url()).origin, 'Idempotency-Key': crypto.randomUUID() }, data });
  for (const who of [page, second]) {
    expect((await post(who, '/api/academic/terms', { label: 'Semester 3', academicYear: 2026, semesterNumber: 3 })).status()).toBe(201);
    expect((await post(who, '/api/careers/applications', { company: 'Example Works', role: 'Intern' })).status()).toBe(201);
  }
  expect((await (await page.request.get('/api/academic/terms')).json()).terms).toHaveLength(1);

  // An item saved on one device and removed again is remembered as removed, not refused.
  const save = (value, updatedAt) => page.request.put('/api/me/sync', { headers: { origin: new URL(page.url()).origin }, data: { items: [{ key: 'jiit-toppers:cgpa-planner:v1', value, updatedAt }] } });
  const synced = async who => (await (await who.request.get('/api/me/sync')).json()).items.find(item => item.key === 'jiit-toppers:cgpa-planner:v1');
  expect((await save('{}', Date.now() - 2000)).status()).toBe(200);
  expect((await synced(page)).value).toBe('{}');
  expect((await save(null, Date.now() - 1000)).status()).toBe(200);
  expect((await synced(page)).value).toBeNull();
  expect(await synced(second)).toBeUndefined();

  // No filter at all: still only the student's own rows.
  const terms = await as(asha.id, tx => tx.academicTerm.findMany());
  expect(terms.map(term => term.userId)).toEqual([asha.id]);
  expect((await as(asha.id, tx => tx.jobApplication.findMany())).every(row => row.userId === asha.id)).toBe(true);
  const hers = await db.academicTerm.findFirstOrThrow({ where: { userId: bela.id } });
  expect(await as(asha.id, tx => tx.academicTerm.updateMany({ data: { label: 'Changed' }, where: { id: hers.id } }))).toEqual({ count: 0 });
  expect(await as(asha.id, tx => tx.academicTerm.deleteMany({ where: { id: hers.id } }))).toEqual({ count: 0 });
  await expect(as(asha.id, tx => tx.academicTerm.create({ data: { userId: bela.id, label: 'Planted', academicYear: 2025, semesterNumber: 1 } }))).rejects.toThrow(/row-level security/);
  // Handing a row to someone else is refused too.
  await expect(as(asha.id, tx => tx.academicTerm.updateMany({ data: { userId: bela.id } }))).rejects.toThrow(/row-level security/);
  // The role reaches nothing beyond these tables, and nobody named means no rows.
  await expect(as(asha.id, tx => tx.user.findMany())).rejects.toThrow(/permission denied/);
  await expect(as(asha.id, tx => tx.driveAccount.findMany())).rejects.toThrow(/permission denied/);
  expect(await as('', tx => tx.academicTerm.count())).toBe(0);

  // Every private table has the rule, and the role cannot sign in or skip it.
  const rules = await db.$queryRaw`SELECT tablename::text AS name FROM pg_policies WHERE policyname = 'own_rows' AND 'jt_student' = ANY(roles)`;
  expect(rules.map(row => row.name).sort()).toEqual([...PRIVATE].sort());
  const [role] = await db.$queryRaw`SELECT rolcanlogin, rolbypassrls, rolsuper FROM pg_roles WHERE rolname = 'jt_student'`;
  expect(role).toEqual({ rolcanlogin: false, rolbypassrls: false, rolsuper: false });
  // The switch ends with the transaction, so the shared connection is itself again.
  const [after] = await db.$queryRaw`SELECT current_user <> 'jt_student' AS released`;
  expect(after.released).toBe(true);
  await other.close();
});
