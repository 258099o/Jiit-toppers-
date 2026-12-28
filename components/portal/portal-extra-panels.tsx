'use client';

import { useCallback, useEffect, useState } from 'react';
import { failureText } from '@/lib/client/api-errors.mjs';
import { BedDouble, BookOpen, ClipboardList, IndianRupee, TriangleAlert, Users } from 'lucide-react';
import { EmptyState, SkeletonCard, formatDate } from '@/components/ui/display';
import type { ExamMarkRow, FeeSummary, GradeCardRow, HostelDetail, PortalSemester, Registration, SubjectFaculty } from '@/lib/portal/protocol.mjs';
import type { PortalSession } from '@/lib/portal/protocol.mjs';
import { currentJiitRecord } from '@/lib/client/jiit-record';
import { contextOf } from '@/lib/client/portal-store';
import { renewPortalSession, usePortalCall } from './use-portal-call';

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };
type PanelProps = { session: PortalSession; onExpired: () => void };

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const money = (value: number | null) => (value === null ? '—' : rupees.format(value));

function Failure({ message }: { message: string }) {
  return <div className="notice notice-danger" role="alert"><TriangleAlert size={16} aria-hidden="true" /><div>{message}</div></div>;
}

/** One portal operation, loaded once when the panel mounts. */
function useOnce<T>(session: PortalSession, onExpired: () => void, body: Record<string, unknown>) {
  const call = usePortalCall(session);
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' });
  const key = JSON.stringify(body);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await call<T>(JSON.parse(key));
      if (cancelled) return;
      if (!result.ok) { if (result.expired) onExpired(); setLoad({ state: 'error', message: result.message }); return; }
      setLoad({ state: 'ready', data: result.data });
    })();
    return () => { cancelled = true; };
  }, [call, key, onExpired]);
  return load;
}

/** Registered subjects with their teachers, plus the grade card when it is published. */
export function SubjectsPanel({ session, onExpired }: PanelProps) {
  const call = usePortalCall(session);
  const semesters = useOnce<Registration[]>(session, onExpired, { op: 'registrations' });
  const gradeSemesters = useOnce<Registration[]>(session, onExpired, { op: 'grade-card-semesters' });
  const [chosen, setChosen] = useState('');
  const [subjects, setSubjects] = useState<Load<{ totalCredits: number | null; subjects: SubjectFaculty[] }>>({ state: 'loading' });
  const [card, setCard] = useState<Load<{ subjects: GradeCardRow[] }> | null>(null);

  const list = semesters.state === 'ready' ? semesters.data : [];
  const registrationId = chosen || list[0]?.id || '';
  const hasGradeCard = gradeSemesters.state === 'ready' && gradeSemesters.data.some(item => item.id === registrationId);

  const loadSemester = useCallback(async (id: string, withCard: boolean) => {
    setSubjects({ state: 'loading' });
    setCard(withCard ? { state: 'loading' } : null);
    const [faculty, grades] = await Promise.all([
      call<{ totalCredits: number | null; subjects: SubjectFaculty[] }>({ op: 'subject-faculties', registrationId: id }),
      withCard ? call<{ subjects: GradeCardRow[] }>({ op: 'grade-card', registrationId: id }) : Promise.resolve(null),
    ]);
    if (!faculty.ok && faculty.expired) onExpired();
    setSubjects(faculty.ok ? { state: 'ready', data: faculty.data } : { state: 'error', message: faculty.message });
    if (grades) setCard(grades.ok ? { state: 'ready', data: grades.data } : { state: 'error', message: grades.message });
  }, [call, onExpired]);

  useEffect(() => {
    if (!registrationId || gradeSemesters.state === 'loading') return;
    void Promise.resolve().then(() => loadSemester(registrationId, hasGradeCard));
  }, [registrationId, hasGradeCard, gradeSemesters.state, loadSemester]);

  if (semesters.state === 'loading') return <SkeletonCard lines={5} />;
  if (semesters.state === 'error') return <Failure message={semesters.message} />;
  if (list.length === 0) return <EmptyState icon={BookOpen} title="No registrations yet" description="Your subjects appear here once you are registered for a semester." />;

  const grades = new Map((card?.state === 'ready' ? card.data.subjects : []).map(row => [row.code, row]));

  return (
    <div className="stack">
      <div className="portal-toolbar">
        <label className="field field-inline"><span>Semester</span>
          <select className="input input-sm" value={registrationId} onChange={event => setChosen(event.target.value)}>
            {list.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}
          </select>
        </label>
        {subjects.state === 'ready' && subjects.data.totalCredits !== null && <span className="chip-static">{subjects.data.totalCredits} credits</span>}
        {hasGradeCard && <span className="chip-static">Grade card published</span>}
      </div>
      {subjects.state === 'loading' ? <SkeletonCard lines={5} />
        : subjects.state === 'error' ? <Failure message={subjects.message} />
        : subjects.data.subjects.length === 0 ? <EmptyState icon={Users} title="No subjects listed" description="The portal returned no subjects for this semester." />
        : (
          <ul className="portal-subjects">
            {subjects.data.subjects.map(subject => {
              const grade = grades.get(subject.code);
              return (
                <li key={subject.code || subject.name} className="portal-subject">
                  <div className="portal-subject-head">
                    <div style={{ minWidth: 0 }}>
                      <h3 className="h5">{subject.name}</h3>
                      <span className="tiny muted mono">{[subject.code, subject.credits !== null && `${subject.credits} credits`].filter(Boolean).join(' · ')}</span>
                    </div>
                    {grade?.grade && <span className="portal-grade" aria-label={`Grade ${grade.grade}`}>{grade.grade}</span>}
                  </div>
                  <ul className="portal-teachers">
                    {subject.teachers.length === 0 ? <li className="muted">Teacher not assigned yet</li>
                      : subject.teachers.map(teacher => <li key={teacher.name + teacher.component}><span className="chip-static">{teacher.component || '·'}</span> {teacher.name}</li>)}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      {card?.state === 'error' && <p className="tiny muted">Grade card: {card.message}</p>}
    </div>
  );
}

export function FeesPanel({ session, onExpired }: PanelProps) {
  const load = useOnce<FeeSummary>(session, onExpired, { op: 'fees' });
  if (load.state === 'loading') return <SkeletonCard lines={5} />;
  if (load.state === 'error') return <Failure message={load.message} />;
  const { rows, totals } = load.data;
  if (rows.length === 0) return <EmptyState icon={IndianRupee} title="No fee records" description="The portal has no fee summary for you yet." />;
  return (
    <div className="stack">
      <div className="grid grid-3">
        <div className="stat"><span className="stat-label">Total fee</span><span className="stat-value">{money(totals.amount)}</span></div>
        <div className="stat"><span className="stat-label">Paid</span><span className="stat-value">{money(totals.received)}</span></div>
        <div className={`stat${totals.due > 0 ? ' stat-alert' : ''}`}><span className="stat-label">Due</span><span className="stat-value">{money(totals.due)}</span><span className="stat-hint">{totals.due > 0 ? 'Pay on the official portal' : 'Nothing pending'}</span></div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Semester</th><th scope="col">Fee head</th><th scope="col" className="num">Amount</th><th scope="col" className="num">Paid</th><th scope="col" className="num">Due</th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={`${row.semester}-${row.head}-${index}`}><td>{row.semester || row.academicYear || '—'}</td><th scope="row">{row.head}</th><td className="num">{money(row.amount)}</td><td className="num">{money(row.received)}</td><td className="num">{money(row.due)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="tiny muted">Read-only. Payments are made only on the official JIIT portal.</p>
    </div>
  );
}

export function HostelPanel({ session, onExpired }: PanelProps) {
  const load = useOnce<HostelDetail | null>(session, onExpired, { op: 'hostel' });
  if (load.state === 'loading') return <SkeletonCard lines={4} />;
  if (load.state === 'error') return <Failure message={load.message} />;
  const room = load.data;
  if (!room) return <EmptyState icon={BedDouble} title="No hostel allotment" description="The portal shows no current hostel room for you. Day scholars see this too." />;
  const facts: [string, string | null][] = [
    ['Hostel', room.hostel], ['Type', room.type], ['Floor', room.floor], ['Room', room.room], ['Bed', room.bed],
    ['Allotted on', room.allottedOn ? formatDate(`${room.allottedOn}T00:00:00`) : null],
    ['Valid until', room.until ? formatDate(`${room.until}T00:00:00`) : null],
  ];
  return (
    <div className="portal-room card">
      <span className="icon-tile icon-tile-lg" aria-hidden="true"><BedDouble size={22} /></span>
      <dl className="portal-facts">
        {facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
  );
}

/**
 * Sessional marks. JIIT publishes them as a PDF per semester ("Subject Marks,
 * event wise"), so this fetches that PDF with the student's own session and
 * opens it; nothing is stored.
 */
export function MarksPanel({ session, onExpired }: PanelProps) {
  const semesters = useOnce<PortalSemester[]>(session, onExpired, { op: 'marks-semesters' });
  const [chosen, setChosen] = useState('');
  const [pdf, setPdf] = useState<Load<string>>({ state: 'loading' });
  const list = semesters.state === 'ready' ? semesters.data : [];
  // Start on the semester being studied now (from attendance), else the newest.
  const current = currentJiitRecord()?.attendance?.semesterCode;
  const semester = list.find(item => item.id === chosen) ?? list.find(item => item.code === current) ?? list[0];

  useEffect(() => {
    if (!semester) return;
    let cancelled = false;
    let url = '';
    void (async () => {
      setPdf({ state: 'loading' });
      const load = () => fetch('/api/portal/marks-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ctx: contextOf(session), registrationId: semester.id, registrationCode: semester.code }) });
      let response = await load().catch(() => null);
      if (response?.status === 401 && (await renewPortalSession(session))) response = await load().catch(() => null);
      if (cancelled) return;
      if (!response) { setPdf({ state: 'error', message: 'The JIIT portal is not responding right now.' }); return; }
      if (response.status === 401) { onExpired(); setPdf({ state: 'error', message: 'Your portal session has ended. Connect again to see marks.' }); return; }
      if (!response.ok) {
        const message = await failureText(response, 'JIIT has no marks sheet for this semester yet.');
        if (!cancelled) setPdf({ state: 'error', message });
        return;
      }
      url = URL.createObjectURL(await response.blob());
      if (cancelled) { URL.revokeObjectURL(url); return; }
      setPdf({ state: 'ready', data: url });
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [session, semester, onExpired]);

  if (semesters.state === 'loading') return <SkeletonCard lines={5} />;
  if (semesters.state === 'error') return <Failure message={semesters.message} />;
  if (!semester) return <EmptyState icon={ClipboardList} title="No marks published yet" description="Marks appear here once your teachers publish them on the portal." />;

  return (
    <div className="stack">
      <div className="portal-toolbar">
        <label className="field field-inline"><span>Semester</span>
          <select className="input input-sm" value={semester.id} onChange={event => setChosen(event.target.value)}>
            {list.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}
          </select>
        </label>
      </div>
      {pdf.state === 'loading' ? <SkeletonCard lines={3} />
        : pdf.state === 'error' ? <EmptyState icon={ClipboardList} title="No marks sheet" description={pdf.message} />
        : (
          <div className="stack">
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <a className="btn btn-brand" href={pdf.data} target="_blank" rel="noopener">Open marks for {semester.code}</a>
              <a className="btn btn-secondary" href={pdf.data} download={`marks-${semester.code}.pdf`}>Download</a>
            </div>
            <object className="marks-pdf" data={pdf.data} type="application/pdf" aria-label={`Marks for ${semester.code}`}>
              <p className="small muted">Your browser can’t show the PDF here. Use Open or Download above.</p>
            </object>
          </div>
        )}
    </div>
  );
}
