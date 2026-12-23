'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { CalendarCheck, CalendarPlus, CheckCircle2, GraduationCap, LogOut, RefreshCw, TriangleAlert } from 'lucide-react';
import { LineChart } from '@/components/ui/charts';
import { EmptyState, ProgressRing, SkeletonCard, formatDate } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { Tabs, TabPanel } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { calculateAttendance, calculateSkippableClasses } from '@/lib/academic-calculations.mjs';
import { clearPortalSession, saveAttendanceSnapshot } from '@/lib/client/portal-store';
import { saveJiitRecord } from '@/lib/client/jiit-record';
import { rememberAttendance, rememberTarget, useAttendanceHistory } from '@/lib/client/attendance-history';
import { recentChange, subjectKey, subjectSeries } from '@/lib/attendance/history.mjs';
import { forecastAttendance } from '@/lib/attendance/forecast.mjs';
import { Sparkline } from '@/components/attendance/sparkline';
import dynamic from 'next/dynamic';

// Tabs other than attendance are split out and fetched when opened.
const SubjectsPanel = dynamic(() => import('./portal-extra-panels').then(mod => mod.SubjectsPanel), { loading: () => <SkeletonCard /> });
const FeesPanel = dynamic(() => import('./portal-extra-panels').then(mod => mod.FeesPanel), { loading: () => <SkeletonCard /> });
const MarksPanel = dynamic(() => import('./portal-extra-panels').then(mod => mod.MarksPanel), { loading: () => <SkeletonCard /> });
const HostelPanel = dynamic(() => import('./portal-extra-panels').then(mod => mod.HostelPanel), { loading: () => <SkeletonCard /> });
import { usePortalCall } from './use-portal-call';
import { autofillProfile, describeFilled } from '@/lib/client/autofill';
import { plannerWithPortalResults, semesterFromPortal } from '@/lib/profile/autofill.mjs';
import { useRouter } from 'next/navigation';

const CGPA_PLANNER_KEY = 'jiit-toppers:cgpa-planner:v1';
import type { ExamEvent, ExamSlot, PortalSemester, PortalSession, SemesterGrade, SubjectAttendance } from '@/lib/portal/protocol.mjs';

type Tab = 'attendance' | 'exams' | 'results' | 'more';
type Load<T> = { state: 'idle' } | { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

const TARGETS = [65, 70, 75, 80, 85];

type SortOrder = 'low' | 'high' | 'name';
const SORT_ORDERS: Array<[SortOrder, string]> = [['low', 'Lowest first'], ['high', 'Highest first'], ['name', 'A to Z']];

function AttendancePanel({ session, onExpired }: { session: PortalSession; onExpired: () => void }) {
  const call = usePortalCall(session);
  const router = useRouter();
  const toast = useToast();
  // Not a dependency of the loading effect: it only reports what was filled.
  const fillSemester = useEffectEvent((current: number) => {
    void autofillProfile({ currentSemester: current }).then(filled => {
      if (!filled.length) return;
      toast.success('Profile filled in', describeFilled(filled));
      router.refresh();
    });
  });
  const [semesters, setSemesters] = useState<PortalSemester[]>([]);
  const [styNumber, setStyNumber] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const history = useAttendanceHistory();
  const [target, setTargetState] = useState(() => history?.target ?? 75);
  const setTarget = (value: number) => { setTargetState(value); rememberTarget(value); };
  const [load, setLoad] = useState<Load<SubjectAttendance[]>>({ state: 'idle' });
  const [order, setOrder] = useState<SortOrder>('low');

  const fetchSemester = useCallback(async (semester: PortalSemester, sty: string) => {
    setLoad({ state: 'loading' });
    const result = await call<SubjectAttendance[]>({ op: 'attendance', semester, styNumber: sty });
    if (!result.ok) { if (result.expired) onExpired(); setLoad({ state: 'error', message: result.message }); return; }
    setLoad({ state: 'ready', data: result.data });
    saveAttendanceSnapshot({ semesterCode: semester.code, savedAt: new Date().toISOString(), subjects: result.data });
    saveJiitRecord({ attendance: { semesterCode: semester.code, styNumber: sty, savedAt: new Date().toISOString(), subjects: result.data } });
    rememberAttendance(semester.code, result.data);
  }, [call, onExpired]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoad({ state: 'loading' });
      const meta = await call<{ styNumber: string; semesters: PortalSemester[] }>({ op: 'attendance-meta' });
      if (cancelled) return;
      if (!meta.ok) { if (meta.expired) onExpired(); setLoad({ state: 'error', message: meta.message }); return; }
      setSemesters(meta.data.semesters);
      setStyNumber(meta.data.styNumber);
      const current = semesterFromPortal(meta.data.styNumber);
      if (current) fillSemester(current);
      const first = meta.data.semesters[0];
      if (!first) { setLoad({ state: 'ready', data: [] }); return; }
      setSemesterId(first.id);
      await fetchSemester(first, meta.data.styNumber);
    })();
    return () => { cancelled = true; };
  }, [call, fetchSemester, onExpired]);

  const subjects = useMemo(() => (load.state === 'ready' ? load.data : []), [load]);
  const withPct = subjects.filter(subject => subject.percentage !== null);
  const overall = useMemo(() => {
    const counted = subjects.filter(subject => subject.held && subject.attended !== null);
    const held = counted.reduce((sum, subject) => sum + (subject.held ?? 0), 0);
    const attended = counted.reduce((sum, subject) => sum + (subject.attended ?? 0), 0);
    return held ? (attended / held) * 100 : withPct.length ? withPct.reduce((sum, subject) => sum + (subject.percentage ?? 0), 0) / withPct.length : null;
  }, [subjects, withPct]);
  const below = withPct.filter(subject => (subject.percentage ?? 0) < target).length;
  // Lowest first puts the subjects closest to the cut-off at the top.
  const sorted = useMemo(() => {
    const list = [...subjects];
    const pct = (subject: SubjectAttendance) => subject.percentage ?? Number.POSITIVE_INFINITY;
    if (order === 'low') list.sort((a, b) => pct(a) - pct(b));
    else if (order === 'high') list.sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1));
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [subjects, order]);

  return (
    <div className="stack">
      <div className="portal-toolbar">
        <label className="field field-inline">
          <span>Semester</span>
          <select className="input input-sm" value={semesterId} disabled={!semesters.length} onChange={event => {
            const semester = semesters.find(item => item.id === event.target.value);
            if (semester) { setSemesterId(semester.id); void fetchSemester(semester, styNumber); }
          }}>
            {semesters.map(semester => <option key={semester.id} value={semester.id}>{semester.code}</option>)}
          </select>
        </label>
        <div className="seg" role="radiogroup" aria-label="Attendance target">
          {TARGETS.map(value => (
            <button key={value} type="button" role="radio" aria-checked={target === value} className={`seg-item${target === value ? ' is-active' : ''}`} onClick={() => setTarget(value)}>{value}%</button>
          ))}
        </div>
      </div>

      {load.state === 'loading' || load.state === 'idle' ? <div className="grid grid-auto"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
        : load.state === 'error' ? <div className="notice notice-danger" role="alert"><TriangleAlert size={16} aria-hidden="true" /><div>{load.message}</div></div>
        : subjects.length === 0 ? <EmptyState icon={CalendarCheck} title="No attendance yet" description="The portal has no attendance recorded for this semester." />
        : (
          <>
            <div className="portal-summary">
              <div className="portal-summary-ring">
                <ProgressRing value={overall ?? 0} size={104} stroke={10} label="Overall attendance"><strong>{overall === null ? '—' : `${overall.toFixed(1)}%`}</strong><span className="tiny muted">overall</span></ProgressRing>
              </div>
              <div className="stack stack-sm">
                <p className="h4">{below === 0 ? `Every subject is at or above ${target}%.` : `${below} of ${withPct.length} subjects are below ${target}%.`}</p>
                <p className="small muted">Numbers come straight from the JIIT portal. Skip and catch-up counts assume every remaining class is held and are an estimate, not a university rule.</p>
              </div>
            </div>
            <div className="seg" role="radiogroup" aria-label="Sort subjects">
              {SORT_ORDERS.map(([value, label]) => (
                <button key={value} type="button" role="radio" aria-checked={order === value} className={`seg-item${order === value ? ' is-active' : ''}`} onClick={() => setOrder(value)}>{label}</button>
              ))}
            </div>
            <ul className="portal-subjects">
              {sorted.map(subject => {
                const pct = subject.percentage;
                const counts = subject.held !== null && subject.attended !== null;
                const skip = counts ? calculateSkippableClasses({ held: subject.held!, attended: subject.attended!, target }) : null;
                const need = counts ? calculateAttendance({ held: subject.held!, attended: subject.attended!, target }).classesNeeded : null;
                const ok = pct !== null && pct >= target;
                return (
                  <li key={`${subject.code}-${subject.name}`} className={`portal-subject${ok ? '' : ' is-low'}`}>
                    <div className="portal-subject-head">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="h5 truncate" title={subject.name}>{subject.name}</h3>
                        {subject.code && <span className="tiny muted mono">{subject.code}</span>}
                      </div>
                      <span className={`portal-pct${ok ? '' : ' is-low'}`}>{pct === null ? '—' : `${pct.toFixed(1)}%`}</span>
                    </div>
                    <div className="meter" role="img" aria-label={`${subject.name} attendance ${pct === null ? 'unknown' : `${pct.toFixed(1)} percent`}, target ${target} percent`}>
                      <span className="meter-fill" style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} />
                      <span className="meter-target" style={{ left: `${target}%` }} />
                    </div>
                    <div className="portal-subject-meta">
                      {counts ? <span>{subject.attended}/{subject.held} classes</span> : <span className="muted">Class counts not provided</span>}
                      {subject.components.map(component => <span key={component.key} className="chip-static">{component.label[0]} {component.percentage === null ? '—' : `${component.percentage.toFixed(0)}%`}</span>)}
                    </div>
                    {(() => {
                      const series = subjectSeries(history, subjectKey(subject));
                      if (series.length < 2) return null;
                      const change = recentChange(series, 7);
                      const forecast = forecastAttendance(series, { today: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), target });
                      return (
                        <div className="portal-trend">
                          <Sparkline points={series.map(point => point.pct)} target={target} label={`${subject.name} attendance over the last ${series.length} visits`} />
                          {change !== null && <span className={`tiny ${change < 0 ? 'text-danger' : 'muted'}`}>{change > 0 ? '+' : ''}{change} points this week</span>}
                          {forecast && forecast.classesLeft > 0 && (
                            <span className={`tiny ${forecast.onTrack ? 'muted' : 'text-danger'}`}>
                              Heading for {forecast.projected}% by semester end{!forecast.onTrack && forecast.needOfLeft?.possible ? `; attend ${forecast.needOfLeft.attend} of the next ${forecast.needOfLeft.outOf}` : ''}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    <p className={`portal-advice${ok ? '' : ' is-low'}`}>
                      {!counts ? 'Advice needs class counts from the portal.'
                        : ok ? (skip === 0 ? `On the line. Don't miss the next class.` : `You can miss ${skip} more ${skip === 1 ? 'class' : 'classes'} and stay at ${target}%.`)
                        : need === null ? `${target}% can no longer be reached this way.` : `Attend the next ${need} ${need === 1 ? 'class' : 'classes'} to get back to ${target}%.`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
    </div>
  );
}

const PLANNER_KEY = 'jiit-toppers:exam-events:v1';

function to24h(time: string | null) {
  if (!time) return null;
  const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

function addToPlanner(slots: ExamSlot[], eventName: string) {
  let existing: { title: string; startsAt: string }[] = [];
  try { existing = JSON.parse(window.localStorage.getItem(PLANNER_KEY) ?? '[]'); } catch { existing = []; }
  if (!Array.isArray(existing)) existing = [];
  let added = 0;
  const next = [...existing];
  for (const slot of slots) {
    if (!slot.date) continue;
    const start = new Date(`${slot.date}T${to24h(slot.start) ?? '09:00'}`);
    const endTime = to24h(slot.end);
    const end = endTime ? new Date(`${slot.date}T${endTime}`) : null;
    const title = `${slot.name} · ${eventName}`.slice(0, 120);
    if (Number.isNaN(start.getTime()) || next.some(item => item.title === title && item.startsAt === start.toISOString())) continue;
    next.push({ id: window.crypto.randomUUID(), title, subjectCode: slot.code.slice(0, 24), startsAt: start.toISOString(), endsAt: end && end > start ? end.toISOString() : null, venue: [slot.room, slot.seat && `Seat ${slot.seat}`].filter(Boolean).join(' · ').slice(0, 120), sourceUrl: '', createdAt: new Date().toISOString() } as never);
    added += 1;
  }
  const sorted = next.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 100);
  window.localStorage.setItem(PLANNER_KEY, JSON.stringify(sorted));
  window.dispatchEvent(new Event('jiit-toppers:exam-events-changed'));
  return added;
}

function ExamsPanel({ session, onExpired }: { session: PortalSession; onExpired: () => void }) {
  const call = usePortalCall(session);
  const toast = useToast();
  const [semesters, setSemesters] = useState<PortalSemester[]>([]);
  const [semesterId, setSemesterId] = useState('');
  const [events, setEvents] = useState<ExamEvent[]>([]);
  const [eventId, setEventId] = useState('');
  const [schedule, setSchedule] = useState<Load<ExamSlot[]>>({ state: 'idle' });

  const loadSchedule = useCallback(async (event: ExamEvent) => {
    setSchedule({ state: 'loading' });
    const result = await call<ExamSlot[]>({ op: 'exam-schedule', registrationId: event.registrationId, examEventId: event.id });
    if (!result.ok) { if (result.expired) onExpired(); setSchedule({ state: 'error', message: result.message }); return; }
    setSchedule({ state: 'ready', data: [...result.data].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9')) });
  }, [call, onExpired]);

  const loadEvents = useCallback(async (registrationId: string) => {
    setSchedule({ state: 'loading' });
    const result = await call<ExamEvent[]>({ op: 'exam-events', registrationId });
    if (!result.ok) { if (result.expired) onExpired(); setSchedule({ state: 'error', message: result.message }); return; }
    setEvents(result.data);
    const first = result.data[0];
    setEventId(first?.id ?? '');
    if (first) await loadSchedule(first); else setSchedule({ state: 'ready', data: [] });
  }, [call, loadSchedule, onExpired]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setSchedule({ state: 'loading' });
      const result = await call<PortalSemester[]>({ op: 'exam-semesters' });
      if (cancelled) return;
      if (!result.ok) { if (result.expired) onExpired(); setSchedule({ state: 'error', message: result.message }); return; }
      setSemesters(result.data);
      const first = result.data[0];
      if (!first) { setSchedule({ state: 'ready', data: [] }); return; }
      setSemesterId(first.id);
      await loadEvents(first.id);
    })();
    return () => { cancelled = true; };
  }, [call, loadEvents, onExpired]);

  const current = events.find(event => event.id === eventId);
  return (
    <div className="stack">
      <div className="portal-toolbar">
        <label className="field field-inline"><span>Semester</span>
          <select className="input input-sm" value={semesterId} disabled={!semesters.length} onChange={event => { setSemesterId(event.target.value); void loadEvents(event.target.value); }}>
            {semesters.map(semester => <option key={semester.id} value={semester.id}>{semester.code}</option>)}
          </select>
        </label>
        <label className="field field-inline"><span>Exam</span>
          <select className="input input-sm" value={eventId} disabled={!events.length} onChange={event => { setEventId(event.target.value); const next = events.find(item => item.id === event.target.value); if (next) void loadSchedule(next); }}>
            {events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
          </select>
        </label>
        {schedule.state === 'ready' && schedule.data.some(slot => slot.date) && (
          <Button variant="soft" size="sm" onClick={() => { const added = addToPlanner(schedule.data, current?.name ?? 'Exam'); toast.success(added ? `Added ${added} ${added === 1 ? 'exam' : 'exams'} to your planner` : 'These exams are already in your planner'); }}>
            <CalendarPlus size={15} aria-hidden="true" /> Add to my exam planner
          </Button>
        )}
      </div>
      {schedule.state === 'loading' || schedule.state === 'idle' ? <SkeletonCard lines={5} />
        : schedule.state === 'error' ? <div className="notice notice-danger" role="alert"><TriangleAlert size={16} aria-hidden="true" /><div>{schedule.message}</div></div>
        : schedule.data.length === 0 ? <EmptyState icon={CalendarCheck} title="No schedule published" description="The portal has not published a datesheet for this exam yet." />
        : (
          <ol className="portal-datesheet">
            {schedule.data.map((slot, index) => (
              <li key={`${slot.code}-${index}`} className="portal-slot">
                <div className="portal-slot-date">
                  {slot.date ? <><strong>{formatDate(`${slot.date}T00:00:00`, { day: 'numeric' })}</strong><span>{formatDate(`${slot.date}T00:00:00`, { month: 'short', weekday: 'short' })}</span></> : <span className="tiny">{slot.rawWhen || 'TBA'}</span>}
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 className="h5">{slot.name}</h3>
                  <p className="small muted">{[slot.start && slot.end ? `${slot.start} – ${slot.end}` : slot.start, slot.room && `Room ${slot.room}`, slot.seat && `Seat ${slot.seat}`].filter(Boolean).join(' · ') || slot.rawWhen}</p>
                </div>
                {slot.code && <span className="tiny muted mono">{slot.code}</span>}
              </li>
            ))}
          </ol>
        )}
    </div>
  );
}

function ResultsPanel({ session, onExpired }: { session: PortalSession; onExpired: () => void }) {
  const call = usePortalCall(session);
  const [load, setLoad] = useState<Load<SemesterGrade[]>>({ state: 'idle' });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoad({ state: 'loading' });
      const result = await call<SemesterGrade[]>({ op: 'grades' });
      if (cancelled) return;
      if (!result.ok) { if (result.expired) onExpired(); setLoad({ state: 'error', message: result.message }); return; }
      setLoad({ state: 'ready', data: result.data });
      saveJiitRecord({ results: { savedAt: new Date().toISOString(), semesters: result.data } });
      // Fill the CGPA planner with these results unless the student already typed some.
      try {
        const next = plannerWithPortalResults(window.localStorage.getItem(CGPA_PLANNER_KEY), result.data);
        if (next) window.localStorage.setItem(CGPA_PLANNER_KEY, next);
      } catch { /* storage blocked */ }
    })();
    return () => { cancelled = true; };
  }, [call, onExpired]);

  if (load.state === 'loading' || load.state === 'idle') return <SkeletonCard lines={5} />;
  if (load.state === 'error') return <div className="notice notice-danger" role="alert"><TriangleAlert size={16} aria-hidden="true" /><div>{load.message}</div></div>;
  if (load.data.length === 0) return <EmptyState icon={GraduationCap} title="No results yet" description="Semester results appear here once the portal publishes them." />;
  const latest = load.data[load.data.length - 1];
  return (
    <div className="stack">
      <div className="grid grid-3">
        <div className="stat"><span className="stat-label">Current CGPA</span><span className="stat-value">{latest.cgpa?.toFixed(2) ?? '—'}</span><span className="stat-hint">after semester {latest.semester}</span></div>
        <div className="stat"><span className="stat-label">Latest SGPA</span><span className="stat-value">{latest.sgpa?.toFixed(2) ?? '—'}</span><span className="stat-hint">semester {latest.semester}</span></div>
        <div className="stat"><span className="stat-label">Best SGPA</span><span className="stat-value">{Math.max(...load.data.map(row => row.sgpa ?? 0)).toFixed(2)}</span><span className="stat-hint">across {load.data.length} semesters</span></div>
      </div>
      <div className="card">
        <LineChart label="SGPA by semester" data={load.data.map(row => ({ label: `S${row.semester}`, value: row.sgpa }))} />
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Semester</th><th scope="col" className="num">SGPA</th><th scope="col" className="num">CGPA</th><th scope="col" className="num">Credits</th></tr></thead>
          <tbody>{load.data.map(row => <tr key={row.semester}><th scope="row">Semester {row.semester}</th><td className="num">{row.sgpa?.toFixed(2) ?? '—'}</td><td className="num">{row.cgpa?.toFixed(2) ?? '—'}</td><td className="num">{row.credits ?? '—'}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="tiny muted">Your <a href="/academics?tab=forecast">grade predictor</a> uses these results to predict this semester.</p>
    </div>
  );
}

/** Signed-in view: one place for attendance, the datesheet and results. */
export function PortalWorkspace({ session }: { session: PortalSession }) {
  const [tab, setTab] = useState<Tab>('attendance');
  const [expired, setExpired] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const onExpired = useCallback(() => setExpired(true), []);
  const firstName = session.name.split(' ')[0] ?? '';
  const title = firstName ? firstName.charAt(0) + firstName.slice(1).toLowerCase() : 'Student';

  return (
    <div className="stack stack-lg">
      <div className="portal-identity card">
        <span className="icon-tile icon-tile-lg" aria-hidden="true"><CheckCircle2 size={22} /></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p className="h4">Connected as {title}</p>
          <p className="small muted truncate">{session.enrollmentNo} · {session.instituteLabel}{session.expiresAt ? ` · session ends ${formatDate(session.expiresAt, { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="ghost" size="sm" onClick={() => setRefreshKey(key => key + 1)}><RefreshCw size={15} aria-hidden="true" /> Refresh</Button>
          <Button variant="secondary" size="sm" onClick={clearPortalSession}><LogOut size={15} aria-hidden="true" /> Disconnect</Button>
        </div>
      </div>
      {expired && (
        <div className="notice notice-warning" role="alert">
          <TriangleAlert size={16} aria-hidden="true" />
          <div className="row-between" style={{ flex: 1 }}><span>Your portal session has expired.</span><Button size="sm" variant="brand" onClick={clearPortalSession}>Connect again</Button></div>
        </div>
      )}
      <Tabs<Tab> label="Portal data" idPrefix="portal" value={tab} onChange={setTab} options={[
        { value: 'attendance', label: 'Attendance' },
        { value: 'exams', label: 'Exams & marks' },
        { value: 'results', label: 'Results & subjects' },
        { value: 'more', label: 'Fees & hostel' },
      ]} />
      <TabPanel key={`${tab}-${refreshKey}`} idPrefix="portal" value={tab}>
        {tab === 'attendance' ? <AttendancePanel session={session} onExpired={onExpired} />
          : tab === 'exams' ? <div className="stack stack-lg"><ExamsPanel session={session} onExpired={onExpired} /><section className="stack" aria-label="Marks"><h3 className="h4">Marks</h3><MarksPanel session={session} onExpired={onExpired} /></section></div>
          : tab === 'more' ? <div className="stack stack-lg"><section className="stack" aria-label="Fees"><h3 className="h4">Fees</h3><FeesPanel session={session} onExpired={onExpired} /></section><section className="stack" aria-label="Hostel"><h3 className="h4">Hostel</h3><HostelPanel session={session} onExpired={onExpired} /></section></div>
          : <div className="stack stack-lg"><ResultsPanel session={session} onExpired={onExpired} /><section className="stack" aria-label="Subjects"><h3 className="h4">Subjects and teachers</h3><SubjectsPanel session={session} onExpired={onExpired} /></section></div>}
      </TabPanel>
    </div>
  );
}
