import assert from 'node:assert/strict';
import test from 'node:test';
import { crawl, startCursor } from '../lib/vault/crawl.mjs';
import { DriveError, FOLDER_MIME, driveGet, getEntry, isStudyFile, listFolder, openFile } from '../lib/vault/drive-api.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const folder = (id, name) => ({ id, name, mimeType: FOLDER_MIME, folder: true, canDownload: true });
const file = (id, name, extra = {}) => ({ id, name, mimeType: 'application/pdf', folder: false, canDownload: true, ...extra });
const tree = {
  root: [folder('s1', 'Semester 1'), file('top', 'Read me.pdf')],
  s1: [folder('phy', 'Physics'), folder('root', 'Loop back')],
  phy: [file('n1', 'Notes.pdf'), file('locked', 'No.pdf', { canDownload: false }), file('form', 'Form', { mimeType: 'application/vnd.google-apps.form' })],
};
const list = async id => ({ entries: tree[id], next: null });

test('walks every folder once, remembers the path and leaves out what cannot be read', async () => {
  const saved = [];
  const result = await crawl(startCursor('root'), { list, save: async files => { saved.push(...files); }, checkpoint: async () => {}, deadline: Infinity });
  assert.equal(result.done, true);
  assert.deepEqual(saved.map(f => [f.id, f.path]), [['top', []], ['n1', ['Semester 1', 'Physics']]]);
});

test('a sync that runs out of time continues where it stopped', async () => {
  const saved = [];
  let clock = 0;
  const options = { list, save: async files => { saved.push(...files.map(f => f.id)); }, checkpoint: async () => {}, now: () => clock++, parallel: 1 };
  const first = await crawl(startCursor('root'), { ...options, deadline: 1 });
  assert.equal(first.done, false);
  const second = await crawl(JSON.parse(JSON.stringify(first.cursor)), { ...options, deadline: Infinity });
  assert.equal(second.done, true);
  assert.deepEqual(saved, ['top', 'n1']);
});

test('reads every page of a large folder', async () => {
  const saved = [];
  await crawl(startCursor('big'), {
    list: async (id, token) => (token ? { entries: [file('b', 'b')], next: null } : { entries: [file('a', 'a')], next: 'p2' }),
    save: async files => { saved.push(...files.map(f => f.id)); }, checkpoint: async () => {}, deadline: Infinity,
  });
  assert.deepEqual(saved, ['a', 'b']);
});

test('nothing moves on if saving fails, so no file is skipped', async () => {
  let checkpoints = 0;
  await assert.rejects(crawl(startCursor('root'), { list, save: async () => { throw new Error('db'); }, checkpoint: async () => { checkpoints += 1; }, deadline: Infinity }));
  assert.equal(checkpoints, 0);
});

test('follows shortcuts and marks link-shared files', async () => {
  const fetcher = async () => json({ files: [
    { id: 'x', name: 'Shortcut', mimeType: 'application/vnd.google-apps.shortcut', shortcutDetails: { targetId: 'real', targetMimeType: 'application/pdf' } },
    { id: 'y', name: 'Open', mimeType: 'application/pdf', size: '12', permissionIds: ['anyoneWithLink'] },
  ] });
  const { entries } = await listFolder('t', 'abc', { fetcher });
  assert.deepEqual(entries.map(e => [e.id, e.isPublic, e.size]), [['real', false, null], ['y', true, 12]]);
});

test('waits and retries when Google is busy, and gives up on a real refusal', async () => {
  let calls = 0;
  const pause = async () => {};
  const busy = async () => (++calls < 3 ? json({ error: { errors: [{ reason: 'userRateLimitExceeded' }] } }, 403) : json({ ok: 1 }));
  assert.deepEqual(await driveGet('t', '/files', {}, { fetcher: busy, pause }), { ok: 1 });
  assert.equal(calls, 3);
  calls = 0;
  const denied = async () => { calls += 1; return json({ error: { errors: [{ reason: 'insufficientFilePermissions' }] } }, 403); };
  await assert.rejects(driveGet('t', '/files', {}, { fetcher: denied, pause }), error => error instanceof DriveError && error.code === 'DRIVE_FORBIDDEN');
  assert.equal(calls, 1);
});

test('says when the Drive API is switched off for the project', async () => {
  const off = async () => json({ error: { status: 'PERMISSION_DENIED', errors: [{ reason: 'accessNotConfigured' }] } }, 403);
  await assert.rejects(driveGet('t', '/files', {}, { fetcher: off }), { code: 'DRIVE_API_DISABLED' });
});

test('an id cannot carry a query or a path', async () => {
  const never = async () => { throw new Error('should not be called'); };
  for (const id of ["a' or name != '", '../about', '', 'x'.repeat(200)]) {
    await assert.rejects(listFolder('t', id, { fetcher: never }), { code: 'DRIVE_NOT_FOUND' });
    await assert.rejects(getEntry('t', id, { fetcher: never }), { code: 'DRIVE_NOT_FOUND' });
    await assert.rejects(openFile('t', id, 'application/pdf', { fetcher: never }), { code: 'DRIVE_NOT_FOUND' });
  }
});

test('a file in the bin counts as gone', async () => {
  await assert.rejects(getEntry('t', 'abc', { fetcher: async () => json({ id: 'abc', name: 'x', mimeType: 'application/pdf', trashed: true }) }), { code: 'DRIVE_NOT_FOUND' });
});

test('opens Google documents as PDF and passes ranges on for real files', async () => {
  const calls = [];
  const fetcher = async (url, init) => { calls.push([url, init.headers.range]); return new Response('x'); };
  await openFile('t', 'doc', 'application/vnd.google-apps.document', { fetcher, range: 'bytes=0-1' });
  await openFile('t', 'pdf', 'application/pdf', { fetcher, range: 'bytes=0-1' });
  assert.match(calls[0][0], /\/files\/doc\/export\?mimeType=application%2Fpdf/);
  assert.equal(calls[0][1], undefined);
  assert.match(calls[1][0], /\/files\/pdf\?alt=media/);
  assert.equal(calls[1][1], 'bytes=0-1');
  assert.equal(isStudyFile(file('s', 's', { mimeType: 'application/vnd.google-apps.site' })), false);
});
