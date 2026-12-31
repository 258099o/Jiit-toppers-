'use client';

import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import { ClipboardPaste, ExternalLink, FileUp, Trash2, TriangleAlert } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { currentJiitRecord, useJiitRecord } from '@/lib/client/jiit-record';
import { readImport, saveImport, type Refusal } from '@/lib/client/portal-import';
import { SHARED_PROBLEMS, takeShared, type SharedResult } from '@/lib/client/shared-import';
import { PORTAL_HOME_URL, isAnotherStudent } from '@/lib/portal/handoff.mjs';
import { MAX_PDF_BYTES } from '@/lib/portal/import-pdf.mjs';
import { KIND_LABELS, checkRows, type ImportKind, type PortalImport } from '@/lib/portal/import-text.mjs';
import { formatDate } from '@/components/ui/display';
import './portal-connect.css';

const PLACES: Record<ImportKind, string> = { attendance: 'Attendance', marks: 'Marks', exams: 'Datesheet', results: 'Results' };

/**
 * My JIIT without an add-on: the student copies a page they are looking at on
 * JIIT's portal, or picks its PDF. It is read in this browser, shown for
 * checking, and saved only when they press Save.
 */
export function PortalImport({ shared = null }: { shared?: SharedResult | null }) {
  const toast = useToast();
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(shared && shared !== 'ready' ? { ok: false, reason: shared, message: SHARED_PROBLEMS[shared], next: '' } : null);
  const [page, setPage] = useState<PortalImport | null>(null);

  const read = async (source: string | Uint8Array) => {
    setBusy(true);
    setRefusal(null);
    const result = await readImport(source);
    setBusy(false);
    if (!result.ok) { setRefusal(result); return; }
    if (isAnotherStudent(currentJiitRecord(), result)) {
      setRefusal({ ok: false, reason: 'other-student', message: 'That page belongs to a different enrollment number.', next: 'My JIIT was left as it is. Sign out of JIIT Toppers first to import another student’s page.' });
      return;
    }
    setPage(result);
  };

  const openShared = useEffectEvent(async () => {
    const source = await takeShared();
    if (source) await read(source);
    else setRefusal({ ok: false, reason: 'missed', message: SHARED_PROBLEMS.missed, next: '' });
  });
  useEffect(() => {
    if (!shared) return;
    // Reloading the page must not look for the same share again.
    window.history.replaceState(null, '', window.location.pathname);
    if (shared !== 'ready') return;
    // A moment later, so that a mount React throws away does not take the share with it.
    const timer = window.setTimeout(() => void openShared(), 0);
    return () => window.clearTimeout(timer);
  }, [shared]);

  const paste = async () => {
    try {
      const copied = await navigator.clipboard.readText();
      setText(copied);
      await read(copied);
    } catch {
      toast.info('Paste it yourself', 'Your browser didn’t allow it. Press and hold in the box, then choose Paste.');
    }
  };

  const pick = async (chosen: File | undefined) => {
    if (!chosen) return;
    if (chosen.size > MAX_PDF_BYTES) { setRefusal({ ok: false, reason: 'too-long', message: 'That PDF is larger than 5 MB.', next: 'Choose the PDF you downloaded from the JIIT portal.' }); return; }
    await read(new Uint8Array(await chosen.arrayBuffer()));
  };

  if (page) {
    return <Preview page={page} onBack={() => setPage(null)} onSaved={() => { setPage(null); setText(''); toast.success(`${PLACES[page.kind]} saved`, 'Marked as imported by you.'); }} />;
  }

  return (
    <div className="stack portal-import">
      <ol className="portal-handoff-steps">
        <li>
          <strong>Sign in on the JIIT portal and open one page.</strong>
          <span className="small muted">Attendance, exam schedule, marks or SGPA/CGPA.</span>
          <a className="btn btn-sm" href={PORTAL_HOME_URL} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> Open JIIT portal</a>
        </li>
        <li>
          <strong>Select everything on that page and copy it.</strong>
          <span className="small muted">Press and hold on the table, choose Select all, then Copy. On a computer, use Ctrl+A and Ctrl+C.</span>
        </li>
        <li>
          <label htmlFor={`${id}-text`}><strong>Paste it here.</strong></label>
          <textarea id={`${id}-text`} className="textarea portal-import-text" value={text} onChange={event => setText(event.target.value)} placeholder="The page’s text, with its column headings" spellCheck={false} autoComplete="off" />
          <div className="row portal-import-actions">
            {text.trim()
              ? <button type="button" className="btn btn-brand" disabled={busy} onClick={() => void read(text)}>Read this page</button>
              : <button type="button" className="btn btn-brand" disabled={busy} onClick={() => void paste()}><ClipboardPaste size={16} aria-hidden="true" /> Paste</button>}
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => file.current?.click()}><FileUp size={16} aria-hidden="true" /> Choose the portal’s PDF</button>
            <input ref={file} type="file" accept="application/pdf,.pdf" hidden aria-label="Portal PDF" onChange={event => { void pick(event.target.files?.[0]); event.target.value = ''; }} />
          </div>
        </li>
      </ol>
      <div role="status">
        {busy && <p className="small muted row" style={{ gap: 6, margin: 0 }}><span className="btn-spinner" aria-hidden="true" /> Reading…</p>}
        {refusal && (
          <div className="notice notice-warning">
            <TriangleAlert size={16} aria-hidden="true" />
            <div><strong>{refusal.message}</strong>{refusal.next && <> {refusal.next}</>}</div>
          </div>
        )}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Read inside your browser. The text and the PDF are not uploaded, and nothing is saved until you have checked it.</p>
    </div>
  );
}

type Row = Record<string, unknown>;
type Column = { key: string; label: string; type?: 'number' | 'date'; wide?: boolean; optional?: boolean };

const COLUMNS: Record<ImportKind, Column[]> = {
  attendance: [{ key: 'name', label: 'Subject', wide: true }, { key: 'attended', label: 'Attended', type: 'number' }, { key: 'held', label: 'Held', type: 'number' }, { key: 'percentage', label: '%', type: 'number' }],
  marks: [{ key: 'subject', label: 'Subject', wide: true }, { key: 'exam', label: 'Exam' }, { key: 'obtained', label: 'Marks', type: 'number' }, { key: 'full', label: 'Out of', type: 'number' }],
  exams: [{ key: 'name', label: 'Subject', wide: true }, { key: 'date', label: 'Date', type: 'date' }, { key: 'start', label: 'Starts', optional: true }, { key: 'end', label: 'Ends', optional: true }, { key: 'room', label: 'Room', optional: true }, { key: 'seat', label: 'Seat', optional: true }],
  results: [{ key: 'semester', label: 'Semester', type: 'number' }, { key: 'sgpa', label: 'SGPA', type: 'number' }, { key: 'cgpa', label: 'CGPA', type: 'number' }, { key: 'credits', label: 'Credits', type: 'number' }],
};

function Preview({ page, onBack, onSaved }: { page: PortalImport; onBack: () => void; onSaved: () => void }) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [rows, setRows] = useState<Row[]>(() => page.rows.map(row => ({ ...row })));
  const [semesterCode, setSemesterCode] = useState(page.semesterCode);
  const [examName, setExamName] = useState('');
  const [tried, setTried] = useState(false);
  const saved = useJiitRecord()?.[page.kind];
  const { kind } = page;

  useEffect(() => { heading.current?.focus(); }, []);

  const problems = checkRows(kind, rows);
  const needsSemester = kind !== 'results' && !semesterCode.trim();
  const needsExam = kind === 'exams' && !examName.trim();
  const change = (at: number, column: Column, value: string) => setRows(current => current.map((row, index) => {
    if (index !== at) return row;
    const next: Row = { ...row, [column.key]: column.type === 'number' ? (value === '' ? null : Number(value)) : column.optional || column.type === 'date' ? value || null : value };
    const { held, attended } = next as { held?: number | null; attended?: number | null };
    if (kind === 'attendance' && column.key !== 'percentage' && held && typeof attended === 'number') next.percentage = Math.round((attended / held) * 1000) / 10;
    return next;
  }));

  const save = () => {
    setTried(true);
    if (!rows.length || Object.keys(problems).length || needsSemester || needsExam) return;
    saveImport({ ...page, rows } as unknown as PortalImport, { semesterCode: semesterCode.trim().toUpperCase().slice(0, 40), examName: examName.trim().slice(0, 40) });
    onSaved();
  };

  let replaces: ReactNode = null;
  if (saved) {
    const day = formatDate(saved.savedAt, { day: 'numeric', month: 'short' });
    const other = 'semesterCode' in saved && semesterCode && saved.semesterCode !== semesterCode.trim().toUpperCase() ? ` for ${saved.semesterCode}` : '';
    replaces = <p className="small muted" style={{ margin: 0 }}>Saving replaces the {KIND_LABELS[kind]}{other} {saved.source === 'import' ? 'you imported' : 'synced from JIIT'} on {day}.</p>;
  }

  return (
    <section className="stack portal-import" aria-labelledby={`${id}-title`}>
      <div>
        <h3 id={`${id}-title`} ref={heading} tabIndex={-1} className="h4">Check your {KIND_LABELS[kind]}</h3>
        <p className="small muted">Compare this with the portal and correct anything that is wrong.{kind === 'attendance' && ' Add attended and held classes if you want skip advice; the portal’s table may show only percentages.'}{kind === 'exams' && ' Upcoming papers are also added to your exam planner.'}</p>
      </div>
      {page.skipped > 0 && (
        <div className="notice notice-warning"><TriangleAlert size={16} aria-hidden="true" /><div><strong>{page.skipped} {page.skipped === 1 ? 'row was' : 'rows were'} left out</strong> because {page.skipped === 1 ? 'it' : 'they'} could not be read with certainty. Copy the page again to include {page.skipped === 1 ? 'it' : 'them'}.</div></div>
      )}
      {page.alsoFound.length > 0 && <p className="small muted" style={{ margin: 0 }}>That page also had {page.alsoFound.map(other => KIND_LABELS[other]).join(' and ')}. Copy that table by itself to import it.</p>}

      {kind !== 'results' && (
        <div className="portal-import-about">
          <label className="field"><span className="field-label">Semester</span>
            <input className="input" value={semesterCode} maxLength={40} placeholder="2026ODDSEM" autoCapitalize="characters" aria-invalid={tried && needsSemester} aria-describedby={tried && needsSemester ? `${id}-semester` : undefined} onChange={event => setSemesterCode(event.target.value)} />
            {tried && needsSemester && <span id={`${id}-semester`} className="field-error">Type the semester shown on the portal.</span>}
          </label>
          {kind === 'exams' && (
            <label className="field"><span className="field-label">Exam</span>
              <input className="input" value={examName} maxLength={40} placeholder="T1" aria-invalid={tried && needsExam} aria-describedby={tried && needsExam ? `${id}-exam` : undefined} onChange={event => setExamName(event.target.value)} />
              {tried && needsExam && <span id={`${id}-exam`} className="field-error">Type which exam this is, such as T1.</span>}
            </label>
          )}
        </div>
      )}

      <ul className="portal-import-rows">
        {rows.map((row, at) => {
          const name = String(row.name ?? row.subject ?? (row.semester ? `semester ${row.semester}` : `row ${at + 1}`));
          return (
            <li key={at} className={`portal-import-row is-${kind}`}>
              {COLUMNS[kind].map(column => (
                <label key={column.key} className={column.wide ? 'is-wide' : undefined}>
                  <span>{column.label}</span>
                  <input className="input input-sm" type={column.type ?? 'text'} step={column.type === 'number' ? 'any' : undefined} min={column.type === 'number' ? 0 : undefined} maxLength={column.type ? undefined : 140}
                    value={(row[column.key] ?? '') as string | number} aria-label={`${column.label}, ${name}`} aria-invalid={problems[at] ? true : undefined} aria-describedby={problems[at] ? `${id}-problem-${at}` : undefined}
                    onChange={event => change(at, column, event.target.value)} />
                </label>
              ))}
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove ${name}`} onClick={() => setRows(current => current.filter((_, index) => index !== at))}><Trash2 size={15} aria-hidden="true" /></button>
              {problems[at] && <p id={`${id}-problem-${at}`} className="field-error">{problems[at]}</p>}
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="small muted" style={{ margin: 0 }}>No rows left. Go back and copy the page again.</p>}

      {replaces}
      <div className="row portal-import-actions">
        <button type="button" className="btn btn-brand" disabled={!rows.length} onClick={save}>Save to My JIIT</button>
        <button type="button" className="btn btn-ghost" onClick={onBack}>Back</button>
      </div>
      {tried && Object.keys(problems).length > 0 && <p className="field-error" role="alert" style={{ margin: 0 }}>Correct the marked rows first.</p>}
    </section>
  );
}
