'use client';

import { rememberAttendance } from '@/lib/client/attendance-history';
import { addSlotsToPlanner } from '@/lib/client/exam-planner';
import { saveJiitRecord } from '@/lib/client/jiit-record';
import { saveAttendanceSnapshot } from '@/lib/client/portal-store';
import { readPortalPdf } from '@/lib/portal/import-pdf.mjs';
import { parsePortalText, type ImportRefusal, type PortalImport } from '@/lib/portal/import-text.mjs';

export type Refusal = Omit<ImportRefusal, 'reason'> & { reason: string };

/** Reads pasted text or a PDF inside this browser. pdf.js is fetched only when there is a PDF. */
export async function readImport(source: string | Uint8Array): Promise<PortalImport | Refusal> {
  if (typeof source === 'string') return parsePortalText(source);
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
    const read = await readPortalPdf(pdfjs, source);
    return read.ok ? parsePortalText(read.text) : read;
  } catch {
    return { ok: false, reason: 'offline', message: 'The PDF reader could not load.', next: 'Check your connection and try again, or paste the page’s text instead.' };
  }
}

/** Saves checked rows where a sync would, marked as the student's own import. */
export function saveImport(page: PortalImport, { semesterCode, examName }: { semesterCode: string; examName: string }) {
  const savedAt = new Date().toISOString();
  const source = 'import' as const;
  if (page.kind === 'attendance') {
    // Class counts decide the percentage whenever there are any.
    const subjects = page.rows.map(row => ({ ...row, percentage: row.held && row.attended !== null ? (row.attended / row.held) * 100 : row.percentage }));
    saveAttendanceSnapshot({ semesterCode, savedAt, subjects, source });
    saveJiitRecord({ attendance: { semesterCode, savedAt, subjects, source } });
    if (subjects.some(row => row.held)) rememberAttendance(semesterCode, subjects);
  } else if (page.kind === 'marks') {
    saveJiitRecord({ marks: { semesterCode, savedAt, rows: page.rows, source } });
  } else if (page.kind === 'results') {
    saveJiitRecord({ results: { savedAt, semesters: [...page.rows].sort((a, b) => a.semester - b.semester), source } });
  } else {
    saveJiitRecord({ exams: { semesterCode, savedAt, events: [{ name: examName, slots: page.rows }], source } });
    addSlotsToPlanner(page.rows, examName, { upcomingOnly: true });
  }
}
