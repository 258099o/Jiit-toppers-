import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalogue, loadCatalogue } from '../lib/resources/catalogue.mjs';
const item = {id:'notes-1',title:'Notes',subject:'Math',semester:1,category:'NOTE',driveUrl:'https://drive.google.com/file/d/example/view',uploaderName:'Student'};
test('valid and empty catalogues',()=>{assert.deepEqual(parseCatalogue({schemaVersion:1,resources:[item]}),[item]);assert.deepEqual(parseCatalogue({schemaVersion:1,resources:[]}),[]);});
test('reject unsafe links, duplicate IDs and invalid semesters',()=>{for(const resources of [[{...item,driveUrl:'https://evil.example'}],[item,item],[{...item,semester:9}]])assert.throws(()=>parseCatalogue({schemaVersion:1,resources}));});
test('fetch catalogue without database and reject upstream outage',async()=>{assert.deepEqual(await loadCatalogue(async()=>new Response(JSON.stringify({schemaVersion:1,resources:[item]}))),[item]);await assert.rejects(loadCatalogue(async()=>new Response('',{status:503})));});
