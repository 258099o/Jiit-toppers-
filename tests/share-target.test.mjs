import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { MAX_PDF_BYTES } from '../lib/portal/import-pdf.mjs';
import { MAX_TEXT } from '../lib/portal/import-text.mjs';

const SITE = 'https://jiit-toppers.vercel.app';

/** The service worker with a pretend cache around it. */
function worker() {
  const handlers = {};
  const kept = new Map();
  const network = [];
  const self = { addEventListener: (type, run) => { handlers[type] = run; }, location: new URL(`${SITE}/sw.js`), skipWaiting() {}, clients: { claim() {} } };
  // Response.redirect needs a full address here; a worker resolves it against its own.
  class WorkerResponse extends Response {
    static redirect(to, status) { return Response.redirect(new URL(to, SITE), status); }
  }
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self, URL, Request, Response: WorkerResponse, Promise,
    caches: { open: async name => ({ put: async (key, value) => { kept.set(`${name} ${key}`, value); }, match: async () => undefined }), keys: async () => [], match: async () => undefined },
    fetch: async request => { network.push(request.url); return new Response('ok'); },
  });
  const send = async (request) => {
    let answer = null;
    handlers.fetch({ request, respondWith: value => { answer = value; } });
    return answer === null ? null : (await answer);
  };
  const share = async fields => {
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    return new URL((await send(new Request(`${SITE}/portal/share`, { method: 'POST', body }))).headers.get('location')).searchParams.get('shared');
  };
  return { send, share, kept, network };
}

const pdf = (size = 100, type = 'application/pdf', start = '%PDF-1.4') => new File([start, new Uint8Array(size)], 'marks.pdf', { type });

test('shared text and PDFs stay on the device until My JIIT takes them', async () => {
  const { share, kept, network } = worker();
  assert.equal(await share({ text: 'Subject\tLecture(%)' }), 'ready');
  assert.equal(await kept.get('jt-share /portal/share').text(), 'Subject\tLecture(%)');
  assert.equal(await share({ file: pdf(), text: 'marks.pdf' }), 'ready');
  assert.equal(kept.get('jt-share /portal/share').headers.get('content-type'), 'application/pdf');
  assert.deepEqual(network, [], 'nothing went to the server');
});

test('other files, other types and anything too large are turned away', async () => {
  const { share, kept } = worker();
  assert.equal(await share({ file: new File(['MZ'], 'a.exe', { type: 'application/x-msdownload' }) }), 'type');
  assert.equal(await share({ file: pdf(100, 'application/pdf', 'MZ') }), 'type', 'only named a PDF');
  assert.equal(await share({ file: pdf(MAX_PDF_BYTES) }), 'large');
  assert.equal(await share({ text: 'x'.repeat(MAX_TEXT + 1) }), 'large');
  assert.equal(await share({ text: '  ' }), 'empty');
  assert.equal(kept.size, 0);
});

test('only the share address is answered: other posts go to the site as before', async () => {
  const { send } = worker();
  assert.equal(await send(new Request(`${SITE}/api/portal/data`, { method: 'POST', body: '{}' })), null);
  assert.equal(await send(new Request('https://other.example/portal/share', { method: 'POST', body: 'x' })), null);
});
