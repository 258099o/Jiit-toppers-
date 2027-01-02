import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { normaliseSlot, detectClashes, toIcs } from '../lib/timetable/timetable.mjs';
import { EVEN_2027_BATCHES, EVEN_2027_128_BATCHES, officialBatchTimetable, officialCampusRooms, searchEven2027Batches } from '../lib/timetable/even-2027.mjs';
const file = name => readFileSync(new URL('../public/timetables/even-2027/'+name, import.meta.url));
const json = name => JSON.parse(file(name));
const catalog = json('catalog.json');
const schedules = JSON.parse(readFileSync(new URL('../lib/timetable/master-schedules.json',import.meta.url)));
const pdfs = JSON.parse(readFileSync(new URL('../lib/timetable/master-pdf-pages.json',import.meta.url)));
const manifest = json('manifest.json');

test('master PDF and every page are accounted for, without former semester-2 dataset',()=>{
  assert.equal(createHash('sha256').update(file('master.pdf')).digest('hex'),manifest.sha256);
  assert.equal(manifest.pages.length,424);
  assert.deepEqual(manifest.pages.map(x=>x.page),Array.from({length:424},(_,i)=>i+1));
  assert.equal(catalog.length,327);
  assert.equal(new Set(catalog.map(x=>x.page)).size,327);
  assert.equal(manifest.pages.filter(x=>x.kind==='weekly').length,327);
  assert.equal(EVEN_2027_BATCHES.length,49);
  assert.equal(EVEN_2027_128_BATCHES.length,32);
  assert.ok(manifest.warnings.includes('2026'));
  assert.ok(manifest.warnings.includes('Integrated M.Tech'));
});

test('all 327 original-page PDFs and structured weekly sessions validate; conflicts remain opt-in',()=>{
  let count=0;
  for(const e of catalog){
    const s=schedules[e.page];
    assert.equal(s.page,e.page);
    assert.equal(s.campus,e.campus);
    assert.equal(s.programme,e.programme);
    assert.equal(s.semester,e.semester);
    assert.equal(s.batch,e.batch);
    assert.ok(Buffer.from(pdfs[e.page],'base64').subarray(0,5).equals(Buffer.from('%PDF-')));
    assert.ok(s.slots.length>0);
    assert.equal(new Set(s.slots.map(x=>x.id)).size,s.slots.length);
    assert.equal(detectClashes(s.slots.filter(x=>!x.optional)).length,0);
    for(const x of s.slots){
      assert.ok(normaliseSlot(x).ok,JSON.stringify(x));
      assert.ok(x.raw.length);
    }
    count+=s.slots.length;
  }
  assert.equal(count,manifest.slots);
  for(const [key,count] of Object.entries(manifest.shared)){
    const rows=json('shared-'+key+'.json'); assert.equal(rows.length,count);
    assert.ok(rows.every(x=>x.optional&&normaliseSlot(x).ok));
  }
});

test('F31 exact merged practical, clash and IST calendar; old batch lookup compatibility',()=>{
  const f31=catalog.find(x=>x.campus==='128'&&x.semester===2&&x.batch==='F31');
  assert.equal(f31.page,338);
  const data=schedules[338];
  const lab=data.slots.find(x=>x.day===1&&x.code==='24B15CS121');
  assert.equal(lab.start,'09:00');assert.equal(lab.end,'10:50');
  assert.ok(data.slots.some(x=>x.optional));
  const slots=officialBatchTimetable('f-31','128');
  assert.ok(slots.some(x=>x.code==='24B15CS121'&&x.end==='10:50'));
  assert.deepEqual(detectClashes(slots),[]);
  const ics=toIcs(data.slots.filter(x=>!x.optional),{startDate:'2027-01-04',weeks:12});
  assert.ok(ics.ok);assert.match(ics.ics,/DTSTART;TZID=Asia\/Kolkata:20270104T090000/);
  assert.match(ics.ics,/DTEND;TZID=Asia\/Kolkata:20270104T105000/);
  assert.equal(officialBatchTimetable('F23','128'),null);
  assert.ok(officialCampusRooms('62').rooms.length>20);
  assert.ok(officialCampusRooms('128').rooms.length>20);
  assert.ok(searchEven2027Batches('PH211').length>0);
});

test('master search, unique batch fallback and room index use current source rather than legacy semester two', async () => {
  const {searchMasterSchedules,masterBatchFallback,masterRoomShares,masterCampusRooms}=await import('../lib/timetable/master-query.mjs');
  const hits=searchMasterSchedules(schedules,'24D11CS215',40);
  assert.ok(hits.some(h=>h.batches.some(b=>b.includes('Sector 128 · Diploma CSE/IT · Sem 4 · CSIT1'))));
  const f31=masterBatchFallback(schedules,'128',2,'F31');
  assert.equal(f31.length,schedules[338].slots.filter(s=>!s.optional).length);
  assert.ok(f31.some(s=>s.code==='24B15CS121'&&s.end==='10:50'));
  assert.equal(masterBatchFallback(schedules,'62',2,'F31'),null);
  assert.equal(masterBatchFallback({a:schedules[338],b:{...schedules[338],programme:'Other'}},'128',2,'F31'),null);
  const [rooms]=masterRoomShares(schedules,'128');
  assert.ok(rooms.some(s=>s.room==='EMBEDDED-LAB'&&s.start==='09:00'&&s.end==='10:50'));
  assert.ok(!rooms.some(s=>s.room==='NOT-LISTED'));
  assert.ok(masterCampusRooms(schedules,'62').rooms.length>20);
});
