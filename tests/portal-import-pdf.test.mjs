import test from 'node:test';
import assert from 'node:assert/strict';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { MAX_PDF_BYTES, readPortalPdf } from '../lib/portal/import-pdf.mjs';
import { parsePortalText } from '../lib/portal/import-text.mjs';
import { MARKS_PAGE, makePdf } from './fixtures/make-pdf.mjs';

test('a marks PDF is read with every number under its own heading', async () => {
  const read = await readPortalPdf(pdfjs, makePdf([MARKS_PAGE]));
  assert.equal(read.ok, true, read.message);
  const page = parsePortalText(read.text);
  assert.equal(page.kind, 'marks');
  assert.equal(page.semesterCode, '2026ODDSEM');
  assert.equal(page.enrollmentNo, '99250121001');
  assert.deepEqual(page.rows, [
    { code: '15B11CI311', subject: 'Data Structures', exam: 'T1', obtained: 14.5, full: 20 },
    { code: '15B11MA301', subject: 'Probability and Random Processes', exam: 'T1', obtained: null, full: 20 },
    { code: '15B11PH111', subject: 'Physics', exam: 'T1', obtained: 18, full: 20 },
  ], 'the blank mark stays blank');
});

test('a table that continues on the next page, with or without its headings again', async () => {
  const row = [[40, 725, '4'], [90, 725, 'ENGLISH(15B11HS111)'], [330, 725, 'T1'], [420, 725, '15'], [500, 725, '20']];
  for (const second of [row, [...MARKS_PAGE.filter(([, y]) => y > 740 && y < 760), ...row]]) {
    const read = await readPortalPdf(pdfjs, makePdf([MARKS_PAGE, second]));
    assert.deepEqual(parsePortalText(read.text).rows.map(item => item.obtained), [14.5, null, 18, 15]);
  }
});

test('other files are refused with a next step', async () => {
  const cases = {
    'not-pdf': new TextEncoder().encode('Subject,Marks'),
    scanned: makePdf([[]]),
    'too-long': new Uint8Array(MAX_PDF_BYTES + 1),
  };
  for (const [reason, bytes] of Object.entries(cases)) {
    const read = await readPortalPdf(pdfjs, bytes);
    assert.equal(read.ok, false, reason);
    assert.equal(read.reason, reason);
    assert.ok(read.message && read.next);
  }
  assert.equal((await readPortalPdf(pdfjs, makePdf(Array.from({ length: 21 }, () => [[40, 700, 'x']])))).reason, 'too-long');
  assert.equal((await readPortalPdf(pdfjs, new TextEncoder().encode('%PDF-1.4 broken'))).reason, 'not-pdf');
  const letter = await readPortalPdf(pdfjs, makePdf([[[40, 700, 'Dear student, your fee is due.']]]));
  assert.equal(parsePortalText(letter.text).reason, 'no-table');
});
