'use client';

import { CalendarCheck, ClipboardList, GraduationCap } from 'lucide-react';
import { formatDate } from '@/components/ui/display';
import { useJiitRecord } from '@/lib/client/jiit-record';

const when = (iso: string) => formatDate(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * The datesheet, marks and results from the last portal sync. Shown whether or
 * not JIIT's session is still open, so the page is never empty once synced.
 */
export function PortalRecord() {
  const record = useJiitRecord();
  if (!record) return null;
  const { exams, marks, results } = record;

  const today = todayIso();
  const slots = (exams?.events ?? []).flatMap(event => event.slots.map(slot => ({ ...slot, event: event.name })));
  const upcoming = slots.filter(slot => !slot.date || slot.date >= today).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9')).slice(0, 8);

  const subjects = new Map<string, { exam: string; obtained: number | null; full: number | null }[]>();
  for (const row of marks?.rows ?? []) subjects.set(row.subject, [...(subjects.get(row.subject) ?? []), row]);
  const examNames = [...new Set((marks?.rows ?? []).map(row => row.exam).filter(Boolean))];

  const graded = (results?.semesters ?? []).filter(row => row.sgpa !== null || row.cgpa !== null);
  const latest = graded[graded.length - 1];

  if (!exams && !marks?.rows.length && !results) return null;
  return (
    <div className="portal-record">
      {exams && (
        <section className="card stack" aria-labelledby="record-exams">
          <div className="row record-head">
            <h2 id="record-exams" className="h4"><CalendarCheck size={18} aria-hidden="true" /> Datesheet</h2>
            <span className="tiny muted">Synced {when(exams.savedAt)}</span>
          </div>
          {upcoming.length ? (
            <ol className="portal-datesheet">
              {upcoming.map((slot, index) => (
                <li key={`${slot.code}-${index}`} className="portal-slot">
                  <div className="portal-slot-date">
                    {slot.date ? <><strong>{formatDate(`${slot.date}T00:00:00`, { day: 'numeric' })}</strong><span>{formatDate(`${slot.date}T00:00:00`, { month: 'short', weekday: 'short' })}</span></> : <span className="tiny">{slot.rawWhen || 'TBA'}</span>}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 className="h5">{slot.name}</h3>
                    <p className="small muted">{[slot.event, slot.start && slot.end ? `${slot.start} – ${slot.end}` : slot.start, slot.room && `Room ${slot.room}`, slot.seat && `Seat ${slot.seat}`].filter(Boolean).join(' · ')}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="small muted">No upcoming exams on the portal for {exams.semesterCode}.</p>}
        </section>
      )}

      {marks && marks.rows.length > 0 && (
        <section className="card stack" aria-labelledby="record-marks">
          <div className="row record-head">
            <h2 id="record-marks" className="h4"><ClipboardList size={18} aria-hidden="true" /> Marks · {marks.semesterCode}</h2>
            <span className="tiny muted">Synced {when(marks.savedAt)}</span>
          </div>
          {subjects.size ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Subject</th>{examNames.map(exam => <th key={exam} scope="col">{exam}</th>)}</tr></thead>
                <tbody>
                  {[...subjects].map(([subject, rows]) => (
                    <tr key={subject}>
                      <th scope="row">{subject}</th>
                      {examNames.map(exam => {
                        const row = rows.find(item => item.exam === exam);
                        return <td key={exam} className="mono">{row?.obtained ?? '–'}{row?.full ? <span className="muted"> / {row.full}</span> : null}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="small muted">Your teachers haven’t published marks for {marks.semesterCode} yet.</p>}
        </section>
      )}

      {results && (
        <section className="card stack" aria-labelledby="record-results">
          <div className="row record-head">
            <h2 id="record-results" className="h4"><GraduationCap size={18} aria-hidden="true" /> Results</h2>
            <span className="tiny muted">Synced {when(results.savedAt)}</span>
          </div>
          {latest ? (
            <>
              <dl className="record-facts">
                <div><dt>CGPA</dt><dd>{latest.cgpa?.toFixed(2) ?? '–'}</dd></div>
                <div><dt>Last SGPA</dt><dd>{latest.sgpa?.toFixed(2) ?? '–'}</dd></div>
                <div><dt>Semesters</dt><dd>{graded.length}</dd></div>
              </dl>
              <ul className="record-sgpa">
                {graded.map(row => (
                  <li key={row.semester}><span>Sem {row.semester}</span><span className="record-bar" style={{ width: `${Math.max(4, ((row.sgpa ?? 0) / 10) * 100)}%` }} aria-hidden="true" /><strong>{row.sgpa?.toFixed(2) ?? '–'}</strong></li>
                ))}
              </ul>
            </>
          ) : <p className="small muted">No published results on the portal yet.</p>}
        </section>
      )}
    </div>
  );
}
