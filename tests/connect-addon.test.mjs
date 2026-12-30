import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';
import { STORES, STORE_FOLDER, ZIP_PATH, addonFiles, storeFiles } from '../scripts/build-connect.mjs';
import { isAnotherStudent, parseHandoff } from '../lib/portal/handoff.mjs';

const source = name => readFileSync(new URL(`../extension/${name}`, import.meta.url), 'utf8');
const SITE = 'https://jiit-toppers.vercel.app';
const PORTAL = 'https://webportal.jiit.ac.in:6011';
const settle = () => new Promise(resolve => setTimeout(resolve, 5));

const jwt = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ exp: 1_830_000_000 })).toString('base64url'), 'c2lnbmF0dXJlLXZhbHVl'].join('.');
const signedIn = { Token: jwt, clientid: 'JAYPEE', userid: 'JIIT2100123', membertype: 'S', name: 'Aarav Śarmā', enrollmentno: '9925012100', instituteid: '11IN1902J000001', institutename: 'JIIT Noida', Username: '9925012100', tokendate: 'Mon Dec 28 2026' };

function area() {
  const data = {};
  return { data, get: async defaults => ({ ...defaults, ...structuredClone(data) }), set: async values => { Object.assign(data, structuredClone(values)); } };
}

/** The background script with a pretend browser around it. */
function background({ openTabs = [] } = {}) {
  const log = { created: [], shown: [], sent: [] };
  const open = new Set(openTabs);
  let listener;
  const session = area();
  const chrome = {
    storage: { session, local: area() },
    runtime: { id: 'addon', onMessage: { addListener: fn => { listener = fn; } } },
    action: { onClicked: { addListener() {} } },
    windows: { update: async () => {} },
    tabs: {
      create: async ({ url }) => { log.created.push(url); },
      update: async tab => { log.shown.push(tab); return { windowId: 1 }; },
      sendMessage: async (tab, message) => { if (!open.has(tab)) throw new Error('no tab'); log.sent.push([tab, message.type]); return { received: true }; },
    },
  };
  runInNewContext(source('background.js'), { chrome, URL, Date, Object, Promise });
  const send = (from, tab, message, id = 'addon') => new Promise(resolve => {
    if (!listener(message, { id, url: `${from}/x`, tab: { id: tab } }, resolve)) resolve('ignored');
  });
  return { send, log, session, open };
}

test('nothing is read from the portal until the student presses Connect', async () => {
  const { send, log } = background({ openTabs: [1] });
  await send(SITE, 1, { type: 'hello' });
  assert.equal((await send(PORTAL, 2, { type: 'portal-ready' })).wanted, false);
  await send(PORTAL, 2, { type: 'portal-session', handoff: '#jiit=x' });
  assert.deepEqual(log.sent, []);
});

test('Connect opens the portal, then hands the session to the page that asked and returns there', async () => {
  const { send, log, session } = background({ openTabs: [1] });
  await send(SITE, 1, { type: 'connect', stay: false });
  assert.deepEqual(log.created, [`${PORTAL}/studentportal/`]);
  assert.equal((await send(PORTAL, 2, { type: 'portal-ready' })).wanted, true);
  await send(PORTAL, 2, { type: 'portal-session', handoff: '#jiit=x' });
  assert.deepEqual(log.sent, [[1, 'session']]);
  assert.deepEqual(log.shown, [1]);
  assert.equal(session.data.held ?? null, null);
  // One press, one session: without "stay connected" the next sign-in is left alone.
  assert.equal((await send(PORTAL, 2, { type: 'portal-ready' })).wanted, false);
});

test('a session waits in memory when the page was closed, and is given out once', async () => {
  const { send, log } = background();
  await send(SITE, 1, { type: 'connect', stay: false });
  await send(PORTAL, 2, { type: 'portal-ready' });
  await send(PORTAL, 2, { type: 'portal-session', handoff: '#jiit=x' });
  assert.equal(log.created.at(-1), `${SITE}/portal`);
  assert.equal((await send(SITE, 3, { type: 'hello' })).handoff, '#jiit=x');
  assert.equal((await send(SITE, 3, { type: 'hello' })).handoff, undefined);
});

test('stay connected brings later sessions without moving the student, until they disconnect', async () => {
  const { send, log } = background({ openTabs: [1] });
  await send(SITE, 1, { type: 'connect', stay: true });
  await send(PORTAL, 2, { type: 'portal-session', handoff: '#jiit=a' });
  log.shown.length = 0;
  assert.equal((await send(PORTAL, 5, { type: 'portal-ready' })).wanted, true);
  await send(PORTAL, 5, { type: 'portal-session', handoff: '#jiit=b' });
  assert.equal(log.sent.length, 2);
  assert.deepEqual(log.shown, []);
  await send(SITE, 1, { type: 'forget' });
  assert.equal((await send(PORTAL, 5, { type: 'portal-ready' })).wanted, false);
});

test('other sites, other add-ons and the wrong tab cannot use it', async () => {
  const { send } = background({ openTabs: [1] });
  assert.equal(await send('https://evil.example', 1, { type: 'connect' }), 'ignored');
  assert.equal(await send(`${SITE}.evil.example`, 1, { type: 'connect' }), 'ignored');
  assert.equal(await send('https://webportal.jiit.ac.in:8443', 1, { type: 'portal-session', handoff: '#jiit=x' }), 'ignored');
  assert.equal(await send(SITE, 1, { type: 'connect' }, 'another-add-on'), 'ignored');
  assert.equal(await send(PORTAL, 2, { type: 'connect' }), 'ignored');
  assert.equal(await send(SITE, 1, { type: 'portal-session', handoff: '#jiit=x' }), 'ignored');
  assert.equal(await send(SITE, 1, { type: 'constructor' }), 'ignored');
});

/** The portal script on a pretend portal tab. */
function portal(store, { wanted = true, port = '6011' } = {}) {
  const sent = [];
  let tick = async () => {};
  let hear;
  runInNewContext(source('portal.js'), {
    location: { port }, sessionStorage: { getItem: key => store[key] ?? null }, btoa, TextEncoder,
    setInterval: fn => { tick = fn; return 1; }, clearInterval: () => {},
    chrome: { runtime: {
      sendMessage: async message => { sent.push(structuredClone(message)); return { wanted }; },
      onMessage: { addListener: fn => { hear = fn; } },
    } },
  });
  return { sent, tick: () => tick(), again: () => hear({ type: 'look-again' }) };
}

test('what the add-on brings passes My JIIT’s checks, with every field the portal keeps', async () => {
  const { sent } = portal(signedIn);
  await settle();
  assert.deepEqual(parseHandoff(sent.at(-1).handoff), {
    token: jwt, expiresAt: new Date(1_830_000_000 * 1000).toISOString(), instituteId: '11IN1902J000001', instituteLabel: 'JIIT Noida',
    memberId: 'JIIT2100123', clientId: 'JAYPEE', memberType: 'S', name: 'Aarav Śarmā', enrollmentNo: '9925012100',
    username: '9925012100', tokenDate: 'Mon Dec 28 2026',
  });
});

test('it waits for the sign-in to finish, sends once, and stays quiet when not wanted', async () => {
  const store = {};
  const page = portal(store);
  await page.tick();
  assert.equal(page.sent.length, 0);
  store.Token = jwt;
  await page.tick();
  assert.ok(!page.sent.some(message => message.type === 'portal-session'));
  Object.assign(store, signedIn);
  await page.tick();
  await page.tick();
  assert.equal(page.sent.filter(message => message.type === 'portal-session').length, 1);

  const unwanted = portal(signedIn, { wanted: false });
  await settle();
  await unwanted.tick();
  await unwanted.tick();
  assert.deepEqual(unwanted.sent.map(message => message.type), ['portal-ready'], 'asks once per sign-in, not every second');
  unwanted.again();
  await settle();
  assert.equal(unwanted.sent.length, 2, 'asks again when the student presses Connect');

  assert.equal(portal(signedIn, { port: '443' }).sent.length, 0);
});

test('the add-on asks for no more than it needs', () => {
  const manifest = JSON.parse(source('manifest.json'));
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.content_scripts.flatMap(script => script.matches).sort(), [`${SITE}/*`, 'https://webportal.jiit.ac.in/*']);
  for (const name of ['background.js', 'portal.js', 'site.js']) assert.doesNotMatch(source(name), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\beval\(|innerHTML/, name);
});

/** Checks a zip entry by entry against the files it should hold. */
function assertHolds(path, files) {
  const zip = readFileSync(path);
  let at = 0;
  for (const { name, data } of files) {
    assert.equal(zip.readUInt32LE(at), 0x04034b50);
    const size = zip.readUInt32LE(at + 18);
    const body = at + 30 + zip.readUInt16LE(at + 26);
    assert.equal(zip.toString('utf8', at + 30, body), name);
    assert.ok(inflateRawSync(zip.subarray(body, body + size)).equals(data), `${name} changed: run node scripts/build-connect.mjs`);
    at = body + size;
  }
  assert.equal(zip.readUInt32LE(at), 0x02014b50, 'and nothing else');
}

test('the download holds the add-on as it is in this repository', () => assertHolds(ZIP_PATH, addonFiles()));

test('each store’s package is current and has only the keys that store knows', () => {
  for (const store of STORES) {
    const files = storeFiles(store);
    assertHolds(join(STORE_FOLDER, `${store}.zip`), files);
    const manifest = JSON.parse(files.find(file => file.name === 'manifest.json').data);
    assert.deepEqual(manifest.permissions, ['storage']);
    assert.deepEqual(manifest.background, store === 'firefox' ? { scripts: ['background.js'] } : { service_worker: 'background.js' });
    assert.equal('browser_specific_settings' in manifest, store === 'firefox');
    assert.equal('minimum_chrome_version' in manifest, store !== 'firefox');
    assert.ok(manifest.description.length <= 132, 'Chrome’s limit');
  }
});

test('another student is recognised by enrollment number', () => {
  assert.equal(isAnotherStudent({ enrollmentNo: '9925012100' }, { enrollmentNo: '9925012199' }), true);
  assert.equal(isAnotherStudent({ enrollmentNo: '9925012100' }, { enrollmentNo: ' 9925012100 ' }), false);
  assert.equal(isAnotherStudent(null, { enrollmentNo: '9925012100' }), false);
  assert.equal(isAnotherStudent({}, { enrollmentNo: '9925012100' }), false);
});
