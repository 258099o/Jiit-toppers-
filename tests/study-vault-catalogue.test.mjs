import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCatalogue, loadCatalogue, withCuratedLinks } from '../lib/resources/catalogue.mjs';
const item = {id:'notes-1',title:'Notes',subject:'Math',semester:1,category:'NOTE',driveUrl:'https://drive.google.com/file/d/example/view',uploaderName:'Student'};
test('valid and empty catalogues',()=>{assert.deepEqual(parseCatalogue({schemaVersion:1,resources:[item]}),[item]);assert.deepEqual(parseCatalogue({schemaVersion:1,resources:[]}),[]);});
test('reject unsafe links, duplicate IDs and invalid semesters',()=>{for(const resources of [[{...item,driveUrl:'https://evil.example'}],[item,item],[{...item,semester:9}]])assert.throws(()=>parseCatalogue({schemaVersion:1,resources}));});
test('fetch catalogue without database and reject upstream outage',async()=>{assert.deepEqual(await loadCatalogue(async()=>new Response(JSON.stringify({schemaVersion:1,resources:[item]}))),[item]);await assert.rejects(loadCatalogue(async()=>new Response('',{status:503})));});
test('curated links follow the published ones, once each, with the ids saved items refer to', () => {
  const link = (id, extra) => ({ title: id, url: `https://drive.google.com/file/d/${id}/view`, kind: 'PYQ', ...extra });
  const subjects = [{ semester: 2, code: 'ABC1', name: 'Physics', links: [link('example'), link('one'), link('one'), link('two', { credit: 'Asha' })] }, { semester: 3, code: 'ABC2', name: 'No links yet' }];
  const all = withCuratedLinks([item], subjects);
  assert.deepEqual(all.map(entry => entry.id), ['notes-1', 'ABC1-1', 'ABC1-2']);
  assert.deepEqual(all[1], { id: 'ABC1-1', title: 'one', subject: 'Physics', semester: 2, category: 'PYQ', driveUrl: 'https://drive.google.com/file/d/one/view', uploaderName: 'JIIT Toppers' });
  assert.equal(all[2].uploaderName, 'Asha');
});
test('the link list stays out of the browser bundle', () => {
  assert.doesNotMatch(readFileSync('components/resource-library.tsx', 'utf8'), /study\/catalog\.mjs/);
});
