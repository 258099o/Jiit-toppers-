import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applicationCreateSchema,
  applicationUpdateSchema,
  discussionCreateSchema,
  eventSchema,
  experienceCreateSchema,
  httpUrl,
  notificationsPatchSchema,
  opportunitySchema,
  preferencesSchema,
  profileUpdateSchema,
  replyCreateSchema,
  resumeCreateSchema,
  deleteAccountSchema,
} from '../lib/validation/platform.mjs';

test('profile updates reject ownership and privilege fields', () => {
  assert.equal(profileUpdateSchema.safeParse({ name: 'Asha' }).success, true);
  assert.equal(profileUpdateSchema.safeParse({ role: 'ADMIN' }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ id: 'someone-else' }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ currentSemester: 13 }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ bio: 'x'.repeat(281) }).success, false);
});

test('http URLs must be absolute http(s)', () => {
  assert.equal(httpUrl.safeParse('https://www.jiit.ac.in/').success, true);
  assert.equal(httpUrl.safeParse('javascript:alert(1)').success, false);
  assert.equal(httpUrl.safeParse('data:text/html,hi').success, false);
  assert.equal(httpUrl.safeParse('/relative/path').success, false);
  assert.equal(httpUrl.safeParse('ftp://example.com').success, false);
});

test('discussions validate category, length and normalise tags', () => {
  const parsed = discussionCreateSchema.parse({
    title: 'How do I prepare for DSA T2?',
    body: 'Looking for a practical two-week plan.',
    category: 'QUESTION',
    tags: ['DSA', 'dsa', 'exams'],
  });
  assert.deepEqual(parsed.tags, ['dsa', 'exams']);
  assert.equal(discussionCreateSchema.safeParse({ title: 'short', body: 'too short', category: 'QUESTION' }).success, false);
  assert.equal(discussionCreateSchema.safeParse({ title: 'A long enough title', body: 'A long enough body', category: 'SPAM' }).success, false);
  assert.equal(discussionCreateSchema.safeParse({ title: 'A long enough title', body: 'A long enough body', category: 'QUESTION', authorId: 'x' }).success, false);
  assert.equal(discussionCreateSchema.safeParse({ title: 'A long enough title', body: 'A long enough body', category: 'QUESTION', tags: ['a b'] }).success, false);
  assert.equal(replyCreateSchema.safeParse({ body: ' ' }).success, false);
});

test('applications accept optional fields as empty strings and parse dates', () => {
  const parsed = applicationCreateSchema.parse({ company: 'Acme', role: 'SDE Intern', url: '', deadline: '2027-01-15', notes: '' });
  assert.equal(parsed.status, 'APPLIED');
  assert.equal(parsed.url, null);
  assert.equal(parsed.notes, null);
  assert.ok(parsed.deadline instanceof Date);
  assert.equal(applicationCreateSchema.safeParse({ company: 'Acme', role: 'SDE', deadline: '15/01/2027' }).success, false);
  assert.equal(applicationCreateSchema.safeParse({ company: 'Acme', role: 'SDE', userId: 'other' }).success, false);
});

test('resume links must be https', () => {
  assert.equal(resumeCreateSchema.safeParse({ title: 'v1', url: 'https://drive.google.com/file/d/abc/view' }).success, true);
  assert.equal(resumeCreateSchema.safeParse({ title: 'v1', url: 'http://example.com/cv.pdf' }).success, false);
});

test('opportunities must cite a source', () => {
  const base = { title: 'Summer internship', company: 'Acme', kind: 'INTERNSHIP', sourceLabel: 'Company careers page' };
  assert.equal(opportunitySchema.safeParse({ ...base, sourceUrl: 'https://acme.example/careers' }).success, true);
  assert.equal(opportunitySchema.safeParse(base).success, false);
});

test('events must end after they start', () => {
  assert.equal(eventSchema.safeParse({ title: 'Tech fest', startsAt: '2027-02-10', endsAt: '2027-02-09' }).success, false);
  assert.equal(eventSchema.safeParse({ title: 'Tech fest', startsAt: '2027-02-10', endsAt: '2027-02-11' }).success, true);
});

test('experiences need enough detail to be useful', () => {
  assert.equal(experienceCreateSchema.safeParse({ company: 'Acme', title: 'SDE interview', content: 'too short' }).success, false);
  assert.equal(experienceCreateSchema.safeParse({ company: 'Acme', title: 'SDE interview', content: 'x'.repeat(100), year: 2026 }).success, true);
});

test('preferences only accept known widgets', () => {
  assert.deepEqual(preferencesSchema.parse({ dashboardWidgets: ['exams', 'exams', 'tasks'] }).dashboardWidgets, ['exams', 'tasks']);
  assert.equal(preferencesSchema.safeParse({ dashboardWidgets: ['<script>'] }).success, false);
});

test('notification patch and account deletion require explicit intent', () => {
  assert.equal(notificationsPatchSchema.safeParse({ all: true }).success, true);
  assert.equal(notificationsPatchSchema.safeParse({ ids: [] }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ confirm: 'yes' }).success, false);
  assert.equal(deleteAccountSchema.safeParse({ confirm: 'DELETE MY ACCOUNT' }).success, true);
});

test('partial updates leave omitted fields untouched and clear empty ones', () => {
  const parsed = applicationUpdateSchema.parse({ status: 'INTERVIEW', notes: '' });
  assert.equal(parsed.status, 'INTERVIEW');
  assert.equal(parsed.notes, null);
  assert.equal(parsed.url, undefined);
  assert.equal(parsed.deadline, undefined);
  assert.equal('company' in parsed && parsed.company !== undefined, false);
});
