'use client';

import Link from 'next/link';
import { failureText, rateLimitText } from '@/lib/client/api-errors.mjs';
import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, DoorOpen, MapPin, Share2, UserRound } from 'lucide-react';
import { EmptyState } from '@/components/ui/display';
import { useDebouncedValue } from '@/components/ui/use-debounced-value';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import { useTimetable, useNow, format12 } from '@/components/timetable/use-timetable';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { messageFor, request } from '@/lib/client/request';
import { DAYS, isoDay } from '@/lib/timetable/timetable.mjs';
import { CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';
import { blockOf, buildRoomIndex, DAY_END, DAY_START, freeFor, freePeriods, roomsAt, roomsForPeriod, roomsFromTimetable, searchTeachers, serialiseIndex, teacherAt, teacherKey, type Campus, type RoomUse, type Teacher } from '@/lib/rooms/free-rooms.mjs';
import {
  findOfficialFaculty,
  normaliseFacultyName,
  searchOfficialFaculty,
  shortDesignation,
  type OfficialFaculty,
} from '@/lib/rooms/jiit-faculty.mjs';
import { FacultyProfileModal } from './faculty-profile-modal';

/** The campus a student shares their rooms for, or '' when not sharing. */
export const SHARE_KEY = 'jiit-toppers:rooms-share:v1';
const SHARED_HASH_KEY = 'jiit-toppers:rooms-shared-hash:v1';

const isCampus = (v: unknown): v is Campus => v === '62' || v === '128';
const isShare = (v: unknown): v is '' | Campus => v === '' || isCampus(v);
const clock = (minutes: number) => format12(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);

type Data = { rooms: RoomUse[]; teachers: Teacher[]; contributors: number };
type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: Data };

function useCampus() {
  return useLocalStorageState<Campus>(CAMPUS_STORAGE_KEY, '62', isCampus);
}

function useCampusRooms(campus: Campus): Load {
  const [result, setResult] = useState<{ campus: Campus; load: Load } | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/rooms?campus=${campus}`, { cache: 'no-store' })
      .then(async res => {
        const body = await res.json().catch(() => null);
        if (!live) return;
        if (!res.ok || !body) setResult({ campus, load: { state: 'error', message: rateLimitText(body) ? rateLimitText(body)! : res.status === 503 ? 'Room data is unavailable right now. Try again in a minute.' : 'Could not load rooms. Check your connection and try again.' } });
        else setResult({ campus, load: { state: 'ready', data: body as Data } });
      })
      .catch(() => live && setResult({ campus, load: { state: 'error', message: 'Could not load rooms. Check your connection and try again.' } }));
    return () => { live = false; };
  }, [campus]);
  return result && result.campus === campus ? result.load : { state: 'loading' };
}

function useMasterCampusRooms(campus: Campus, enabled: boolean): Data | null {
  const [result,setResult] = useState<{campus:Campus;data:Data}|null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(`/timetables/even-2027/rooms-${campus}.json`,{signal:controller.signal})
      .then(res => { if (!res.ok) throw new Error(); return res.json(); })
      .then(data => { if (!controller.signal.aborted) setResult({campus,data}); })
      .catch(() => {});
    return () => controller.abort();
  },[campus,enabled]);
  return result?.campus === campus ? result.data : null;
}

type Cabin = { teacherKey: string; teacherName: string; cabin: string; checkedAt: string | null; addedBy: string | null };

/** Approved teacher cabins on a campus, keyed by teacher. Empty while loading or when unavailable. */
function useCabins(campus: Campus) {
  const [result, setResult] = useState<{ campus: Campus; cabins: Map<string, Cabin> } | null>(null);
  useEffect(() => {
    let live = true;
    void request<{ cabins: Cabin[] }>(`/api/rooms/cabins?campus=${campus}`).then(res => {
      if (live) setResult({ campus, cabins: new Map(res.ok ? res.data.cabins.map(c => [c.teacherKey, c]) : []) });
    });
    return () => { live = false; };
  }, [campus]);
  return result && result.campus === campus ? result.cabins : new Map<string, Cabin>();
}

/** Lets a student suggest where a teacher's cabin is. A moderator checks it before anyone sees it. */
function CabinSuggest({ campus, teacher, current }: { campus: Campus; teacher: string; current: string | null }) {
  const [open, setOpen] = useState(false);
  const [cabin, setCabin] = useState('');
  const [credit, setCredit] = useState(true);
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'sent' } | { kind: 'error'; message: string; signIn: boolean }>({ kind: 'idle' });
  if (state.kind === 'sent') return <span className="list-item-meta" role="status">Thanks. A moderator will check it before it shows here.</span>;
  if (!open) return <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>{current ? 'Suggest a change' : 'Add cabin'}</button>;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState({ kind: 'saving' });
    const res = await request('/api/rooms/cabins', { method: 'POST', body: { campus, teacher, cabin, credit } });
    if (res.ok) { setState({ kind: 'sent' }); return; }
    const signIn = res.status === 401;
    setState({ kind: 'error', signIn, message: signIn ? 'Sign in to add a cabin.' : messageFor(res) });
  };
  return (
    <form className="stack stack-xs cabin-form" onSubmit={e => void submit(e)}>
      <label className="field"><span className="small">Cabin of {teacher}</span>
        <input className="input" value={cabin} onChange={e => setCabin(e.target.value)} placeholder="e.g. FF-12, ABB" maxLength={60} required autoFocus />
      </label>
      <label className="check small"><input type="checkbox" checked={credit} onChange={e => setCredit(e.target.checked)} /> Show my name as the one who added it</label>
      <div className="row" style={{ gap: 6 }}>
        <button type="submit" className="btn btn-brand btn-sm" disabled={state.kind === 'saving' || cabin.trim().length < 2}>{state.kind === 'saving' ? 'Sending…' : 'Send for review'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setState({ kind: 'idle' }); }}>Cancel</button>
      </div>
      {state.kind === 'error' && <p className="small text-danger" role="alert" style={{ margin: 0 }}>{state.message}{state.signIn && <> <Link href="/sign-in?next=/rooms">Sign in</Link></>}</p>}
    </form>
  );
}

function CampusPicker({ campus, setCampus }: { campus: Campus; setCampus: (c: Campus) => void }) {
  return (
    <div className="chip-group" role="group" aria-label="Campus">
      {(['62', '128'] as const).map(c => (
        <button key={c} type="button" className={campus === c ? 'chip is-active' : 'chip'} aria-pressed={campus === c} onClick={() => setCampus(c)}>Sector {c}</button>
      ))}
    </div>
  );
}

function Basis({ contributors }: { contributors: number }) {
  return (
    <p className="small text-muted" style={{ margin: 0 }}>
      Based on {contributors} shared timetable{contributors === 1 ? '' : 's'}. A room can still have a class nobody has shared, a lab or an event, so check the door before you settle in.
    </p>
  );
}

function NoData() {
  return (
    <EmptyState icon={DoorOpen} title="No rooms known for this campus yet" description="Rooms appear here once students share the rooms from their timetables. Share yours below to start the map." />
  );
}

/** Rooms free now, or at a day and time you pick, for as long as you need. */
/**
 * The student's own free periods (gaps between their classes) on the next
 * day that still has one, each with rooms free for the whole gap, the same
 * block as their next class first. Worked out from their timetable; nothing
 * to ask for.
 */
function MyFreePeriods({ rooms }: { rooms: RoomUse[] }) {
  const [slots] = useTimetable();
  const now = useNow();
  const plan = useMemo(() => {
    if (!now || !slots.length) return null;
    const today = isoDay(now);
    const minute = now.getHours() * 60 + now.getMinutes();
    for (let i = 0; i < 7; i += 1) {
      const day = ((today - 1 + i) % 7) + 1;
      if (day === 7) continue;
      const periods = freePeriods(slots, day).filter(p => i > 0 || p.end - Math.max(p.start, minute) >= 30);
      if (periods.length) return { day, label: i === 0 ? 'today' : i === 1 ? 'tomorrow' : `on ${DAYS[day - 1]}`, periods: periods.map(p => ({ ...p, rooms: roomsForPeriod(rooms, day, p) })) };
    }
    return null;
  }, [slots, now, rooms]);
  if (!plan) return null;
  return (
    <section className="card stack stack-sm" aria-labelledby="rooms-mine-title">
      <h2 id="rooms-mine-title" className="h5 row" style={{ gap: 8 }}><CalendarClock size={17} aria-hidden="true" /> Your free periods {plan.label}</h2>
      <ul className="list">
        {plan.periods.map(p => (
          <li key={p.start} className="list-item">
            <div className="list-item-body">
              <span className="list-item-title">{clock(p.start)} to {clock(p.end)}</span>
              <span className="list-item-meta">
                Between {p.before} and {p.after}.{' '}
                {p.rooms.length ? <>Free all the way through: {p.rooms.map(r => `${r.room}${r.sameBlock ? ' (near your next class)' : ''}`).join(', ')}.</> : 'No known room stays free for the whole gap; check the list below.'}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FreeRoomsView() {
  const [campus, setCampus] = useCampus();
  const load = useCampusRooms(campus);
  const [localSlots] = useTimetable();
  const now = useNow();
  const [when, setWhen] = useState<'now' | 'pick'>('now');
  const [pickDay, setPickDay] = useState(0);
  const [pickTime, setPickTime] = useState('10:00');
  const [need, setNeed] = useState(0);
  const [blockFilter, setBlockFilter] = useState<'ALL' | 'CR_LT' | 'ABB' | 'JBS' | 'CL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'free' | 'busy'>('all');
  const [query, setQuery] = useState('');
  const queryField = useEarlyTyping(query, setQuery);
  const debouncedQuery = useDebouncedValue(query, 200);

  const day = when === 'now' ? (now ? isoDay(now) : 1) : pickDay || (now ? isoDay(now) : 1);
  const minute = when === 'now' ? (now ? now.getHours() * 60 + now.getMinutes() : DAY_START) : (Number(pickTime.slice(0, 2)) * 60 + Number(pickTime.slice(3, 5)));
  const closed = day === 7 || minute < DAY_START || minute >= DAY_END;

  const master = useMasterCampusRooms(campus,load.state === 'error' || (load.state === 'ready' && load.data.rooms.length === 0));
  const officialRooms = useMemo(() => master?.rooms ?? [], [master]);
  const localFallbackRooms = useMemo(() => {
    const shared = roomsFromTimetable(localSlots);
    return shared.length > 0 ? serialiseIndex(buildRoomIndex([shared])) : [];
  }, [localSlots]);
  const usingOfficialPreset = (load.state === 'error' || (load.state === 'ready' && load.data.rooms.length === 0)) && officialRooms.length > 0;
  const usingLocalTimetable = (load.state === 'error' || (load.state === 'ready' && load.data.rooms.length === 0)) && !usingOfficialPreset && localFallbackRooms.length > 0;
  const effectiveRooms = useMemo(() => {
    if (load.state === 'ready' && load.data.rooms.length > 0) return load.data.rooms;
    if (usingOfficialPreset) return officialRooms;
    return usingLocalTimetable ? localFallbackRooms : [];
  }, [load, usingOfficialPreset, officialRooms, usingLocalTimetable, localFallbackRooms]);

  const list = useMemo(() => {
    if (effectiveRooms.length === 0) return null;
    const q = debouncedQuery.trim().toUpperCase();
    const matchesBlock = (room: string) => {
      if (blockFilter === 'ALL') return true;
      const b = blockOf(room).toUpperCase();
      if (blockFilter === 'CR_LT') return room.startsWith('CR') || room.startsWith('LT') || room.startsWith('G') || room.startsWith('CS') || room.startsWith('TS') || /^F+\d/.test(room) || b.includes('LECTURE');
      if (blockFilter === 'CL') return room.startsWith('CL') || room.startsWith('PL') || room.startsWith('BT') || room.startsWith('CAD') || room.startsWith('EWS') || b.includes('LAB');
      return b.includes(blockFilter) || room.startsWith(blockFilter);
    };
    const matchesQuery = (room: string) => {
      if (!q) return true;
      const compact = q.replace(/\s+/g, '');
      const dashed = q.replace(/\s+/g, '-');
      return room.includes(dashed) || room.replace(/-/g, '').includes(compact) || blockOf(room).toUpperCase().includes(q);
    };
    const all = roomsAt(effectiveRooms, day, minute).filter(r => matchesBlock(r.room) && matchesQuery(r.room));
    const free = need
      ? freeFor(effectiveRooms, day, minute, need).filter(r => matchesBlock(r.room) && matchesQuery(r.room))
      : all.filter(r => r.free);
    const busy = all.filter(r => !r.free);
    return { free, busy };
  }, [effectiveRooms, day, minute, need, blockFilter, debouncedQuery]);

  return (
    <div className="stack">
      <section className="card stack stack-sm" aria-labelledby="rooms-when-title">
        <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
          <h2 id="rooms-when-title" className="h5">Room Search & Availability</h2>
          <CampusPicker campus={campus} setCampus={setCampus} />
        </div>

        <label className="field">
          <span className="sr-only">Search rooms or blocks</span>
          <input
            ref={queryField}
            className="input"
            type="search"
            placeholder="Search room (e.g. G-6, LT-2, ABB)…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>

        <div className="chip-group" role="group" aria-label="Time">
          <button type="button" className={when === 'now' ? 'chip is-active' : 'chip'} aria-pressed={when === 'now'} onClick={() => setWhen('now')}>Right now</button>
          <button type="button" className={when === 'pick' ? 'chip is-active' : 'chip'} aria-pressed={when === 'pick'} onClick={() => { setWhen('pick'); if (!pickDay && now) setPickDay(Math.min(6, isoDay(now))); }}>Pick a time</button>
          {[[0, 'Any length'], [60, '1 hour'], [120, '2 hours']].map(([m, label]) => (
            <button key={m} type="button" className={need === m ? 'chip is-active' : 'chip'} aria-pressed={need === m} onClick={() => setNeed(m as number)}>{label}</button>
          ))}
        </div>

        {when === 'pick' && (
          <div className="rooms-pick">
            <label className="field"><span>Day</span>
              <select className="input" value={pickDay || 1} onChange={e => setPickDay(Number(e.target.value))}>
                {DAYS.slice(0, 6).map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
              </select>
            </label>
            <label className="field"><span>Time</span><input className="input" type="time" min="08:00" max="18:00" value={pickTime} onChange={e => setPickTime(e.target.value || '10:00')} /></label>
          </div>
        )}

        <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="chip-group" role="group" aria-label="Filter by block">
            {([
              ['ALL', 'All Blocks'],
              ['CR_LT', 'LT / CR / G'],
              ['ABB', 'ABB'],
              ['JBS', 'JBS'],
              ['CL', 'Labs (CL)'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" className={blockFilter === id ? 'chip is-active' : 'chip'} aria-pressed={blockFilter === id} onClick={() => setBlockFilter(id)}>{label}</button>
            ))}
          </div>

          <div className="chip-group" role="group" aria-label="Filter room availability">
            {([
              ['all', 'All'],
              ['free', 'Free only'],
              ['busy', 'In class'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" className={statusFilter === id ? 'chip is-active' : 'chip'} aria-pressed={statusFilter === id} onClick={() => setStatusFilter(id)}>{label}</button>
            ))}
          </div>
        </div>
      </section>

      {effectiveRooms.length > 0 && <MyFreePeriods rooms={effectiveRooms} />}
      {load.state === 'loading' && <div className="skeleton" style={{ height: 220 }} aria-hidden="true" />}
      {load.state === 'error' && !usingLocalTimetable && !usingOfficialPreset && <p className="card text-muted" role="alert">{load.message}</p>}
      {(load.state === 'ready' || usingLocalTimetable || usingOfficialPreset) && (effectiveRooms.length === 0 ? <NoData /> : list && (
        <section className="card stack stack-sm" aria-labelledby="rooms-free-title">
          <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
            <h2 id="rooms-free-title" className="h5">
              {closed
                ? 'Outside class hours'
                : `${list.free.length} free ${list.busy.length ? `· ${list.busy.length} in class` : ''} ${when === 'now' ? 'right now' : `on ${DAYS[day - 1]} at ${clock(minute)}`}`}
            </h2>
            <span className="badge">{usingLocalTimetable ? 'Your timetable rooms' : `Sector ${campus}`}</span>
          </div>
          {closed && <p className="small text-muted" style={{ margin: 0 }}>Classes run {clock(DAY_START)} to {clock(DAY_END)}, Monday to Saturday. Pick a time above to search rooms.</p>}
          {!closed && (
            <>
              {(statusFilter === 'all' || statusFilter === 'free') && (
                list.free.length === 0 ? (
                  statusFilter === 'free' && <p className="text-muted" style={{ margin: 0 }}>{need ? `No known room stays free for ${need / 60} hour${need === 60 ? '' : 's'} from then.` : 'No matching rooms are free right now.'}</p>
                ) : (
                  <ul className="rooms-grid-cards">
                    {list.free.map(r => (
                      <li key={r.room} className="room-tile is-free">
                        <div className="room-tile-top">
                          <strong className="room-tile-code">{r.room}</strong>
                          <span className="badge badge-success">Free</span>
                        </div>
                        <span className="room-tile-block">{blockOf(r.room)}</span>
                        <span className="room-tile-until">
                          {r.free && r.freeUntil >= DAY_END ? 'Free for rest of day' : `Free until ${clock(r.free ? r.freeUntil : 0)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              )}

              {(statusFilter === 'all' || statusFilter === 'busy') && list.busy.length > 0 && (
                statusFilter === 'busy' ? (
                  <ul className="rooms-grid-cards">
                    {list.busy.map(r => (
                      <li key={r.room} className="room-tile is-busy">
                        <div className="room-tile-top">
                          <strong className="room-tile-code">{r.room}</strong>
                          <span className="badge badge-warning">In class</span>
                        </div>
                        <span className="room-tile-block">{blockOf(r.room)}</span>
                        <span className="room-tile-until">Occupied until {clock(r.free ? 0 : r.busyUntil)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <details>
                    <summary className="small strong">Rooms currently in class ({list.busy.length})</summary>
                    <ul className="rooms-grid-cards" style={{ marginTop: 10 }}>
                      {list.busy.map(r => (
                        <li key={r.room} className="room-tile is-busy">
                          <div className="room-tile-top">
                            <strong className="room-tile-code">{r.room}</strong>
                            <span className="badge badge-warning">In class</span>
                          </div>
                          <span className="room-tile-block">{blockOf(r.room)}</span>
                          <span className="room-tile-until">Class until {clock(r.free ? 0 : r.busyUntil)}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )
              )}
            </>
          )}
          <Basis contributors={usingLocalTimetable || load.state !== 'ready' ? 1 : load.data.contributors} />
        </section>
      ))}
    </div>
  );
}

/** Where a teacher is teaching now and next, backed by 405 official JIIT faculty profiles. */
export function TeacherFinder() {
  const [campus, setCampus] = useCampus();
  const load = useCampusRooms(campus);
  const now = useNow();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ name: string; profile: OfficialFaculty | null; teacher: Teacher | null } | null>(null);
  const queryField = useEarlyTyping(query, setQuery);
  const debouncedQuery = useDebouncedValue(query, 200);
  const day = now ? isoDay(now) : 1;
  const minute = now ? now.getHours() * 60 + now.getMinutes() : DAY_START;
  const master = useMasterCampusRooms(campus, load.state === 'error' || (load.state === 'ready' && load.data.teachers.length === 0));
  const officialTeachers = useMemo(() => master?.teachers ?? [], [master]);
  const effectiveTeachers = useMemo(() => {
    if (load.state === 'ready' && load.data.teachers.length > 0) return load.data.teachers;
    return officialTeachers;
  }, [load, officialTeachers]);
  const cabins = useCabins(campus);

  const combinedResults = useMemo(() => {
    const q = debouncedQuery.trim();
    const seen = new Set<string>();
    const out: { name: string; profile: OfficialFaculty | null; teacher: Teacher | null }[] = [];
    if (q.length < 2) {
      for (const profile of searchOfficialFaculty('dr', 12)) {
        const key = normaliseFacultyName(profile.name);
        if (seen.has(key)) continue;
        seen.add(key);
        const teacher = effectiveTeachers.find(t => normaliseFacultyName(t.name) === key) ?? null;
        out.push({ name: profile.name, profile, teacher });
      }
      return out;
    }
    for (const t of searchTeachers(effectiveTeachers, q).slice(0, 10)) {
      const key = normaliseFacultyName(t.name);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name: t.name, profile: findOfficialFaculty(t.name), teacher: t });
    }
    for (const profile of searchOfficialFaculty(q, 12)) {
      const key = normaliseFacultyName(profile.name);
      if (seen.has(key)) continue;
      seen.add(key);
      const teacher = effectiveTeachers.find(t => normaliseFacultyName(t.name) === key) ?? null;
      out.push({ name: profile.name, profile, teacher });
    }
    return out.slice(0, 18);
  }, [debouncedQuery, effectiveTeachers]);

  return (
    <div className="stack">
      <section className="card stack stack-sm" aria-labelledby="teacher-title">
        <h2 id="teacher-title" className="h5">Find a teacher</h2>
        <CampusPicker campus={campus} setCampus={setCampus} />
        <label className="field"><span className="sr-only">Teacher&apos;s name</span>
          <input ref={queryField} className="input" type="search" placeholder="Search any JIIT teacher (e.g. Aakriti, Sandeep, Shweta)…" value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" />
        </label>
        <p className="small text-muted" style={{ margin: 0 }}>
          405 official JIIT faculty profiles + {effectiveTeachers.length} timetable schedules for Sector {campus}. Click any faculty card to view their photo, email, bio, cabin, and full weekly schedule.
        </p>
      </section>

      {combinedResults.length === 0 ? (
        <p className="card text-muted">No teacher matches “{query.trim()}”.</p>
      ) : (
        <ul className="fp-dir-grid">
          {combinedResults.map(item => {
            const statusNow = item.teacher ? teacherAt(item.teacher, day, minute) : { now: null, next: null, today: [] };
            const current = statusNow.now;
            const next = statusNow.next;
            const statusText = current
              ? `In ${current.room} until ${clock(current.end)}`
              : next
                ? `Free now · next ${clock(next.start)} (${next.room})`
                : item.teacher
                  ? 'Free now · likely in cabin'
                  : 'Official JIIT profile';
            const cabin = cabins.get(teacherKey(item.name) ?? '') ?? null;
            return (
              <li key={item.name}>
                <button
                  type="button"
                  className="fp-dir-card"
                  onClick={() => setSelected(item)}
                >
                  <div className="fp-dir-top">
                    <div className="fp-dir-avatar">
                      {item.profile?.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.profile.photo} alt="" loading="lazy" />
                      ) : (
                        <span>{item.name.replace(/^(?:dr|prof)\.?\s+/i, '').slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="fp-dir-meta">
                      <span className="fp-dir-name">{item.name}</span>
                      <span className="fp-dir-desig">{item.profile?.designation ? shortDesignation(item.profile.designation) : 'Faculty'}</span>
                    </div>
                    <span className={`fp-dir-badge${current ? ' is-busy' : ''}`}>
                      {current ? current.room : item.teacher ? 'Free' : 'Profile'}
                    </span>
                  </div>
                  <span className="fp-dir-status">{statusText}</span>
                  {item.profile?.email && <span className="fp-dir-email">{item.profile.email}</span>}
                  {cabin && <span className="fp-dir-cabin"><MapPin size={12} aria-hidden="true" /> Cabin: {cabin.cabin}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <FacultyProfileModal
          open
          onClose={() => setSelected(null)}
          campus={campus}
          name={selected.name}
          profile={selected.profile}
          teacher={selected.teacher}
          cabin={cabins.get(teacherKey(selected.name) ?? '')?.cabin ?? null}
          cabinBy={cabins.get(teacherKey(selected.name) ?? '')?.addedBy ?? null}
          day={day}
          minute={minute}
        />
      )}
    </div>
  );
}

/** Opt in or out of sharing your timetable's rooms, times and teacher names. */
export function ShareRoomsCard({ signedIn }: { signedIn: boolean }) {
  const [slots] = useTimetable();
  const [campus] = useCampus();
  const [share, setShare] = useLocalStorageState<'' | Campus>(SHARE_KEY, '', isShare);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const shareable = useMemo(() => roomsFromTimetable(slots), [slots]);

  const start = async () => {
    setBusy(true); setMessage(null);
    const res = await fetch('/api/rooms/mine', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ campus, slots: shareable }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setMessage(await failureText(res, 'Could not share right now. Try again in a minute.')); return; }
    setShare(campus);
    window.localStorage.setItem(SHARED_HASH_KEY, JSON.stringify([campus, shareable]));
    setMessage('Shared. Thank you: free rooms and teachers now include your timetable, and it updates when you edit it.');
  };
  const stop = async () => {
    setBusy(true); setMessage(null);
    const res = await fetch('/api/rooms/mine', { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setMessage(await failureText(res, 'Could not stop sharing right now. Try again in a minute.')); return; }
    setShare('');
    window.localStorage.removeItem(SHARED_HASH_KEY);
    setMessage('Stopped. What you shared has been deleted.');
  };

  return (
    <section className="card stack stack-sm" aria-labelledby="share-rooms-title">
      <h2 id="share-rooms-title" className="h5 row" style={{ gap: 8 }}><Share2 size={17} aria-hidden="true" /> Help fill the map</h2>
      <p className="small" style={{ margin: 0 }}>
        Share the rooms, times and teacher names from your timetable so everyone can see which rooms are free and where a teacher is. Your name and your subjects are never shared, and you can stop at any time.
      </p>
      {!signedIn ? (
        <p className="small text-muted" style={{ margin: 0 }}><Link href="/sign-in?next=/rooms">Sign in</Link> to share your rooms.</p>
      ) : shareable.length === 0 ? (
        <p className="small text-muted" style={{ margin: 0 }}>Your timetable has no rooms yet. <Link href="/timetable?tab=week">Add your classes</Link> with their rooms, then come back.</p>
      ) : share ? (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="badge badge-success">Sharing for Sector {share}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={stop} disabled={busy}>{busy ? 'Stopping…' : 'Stop sharing'}</button>
        </div>
      ) : (
        <button type="button" className="btn btn-brand btn-sm" style={{ justifySelf: 'start' }} onClick={start} disabled={busy}>
          {busy ? 'Sharing…' : `Share ${new Set(shareable.map(s => s.room)).size} rooms for Sector ${campus}`}
        </button>
      )}
      {message && <p className="small" role="status" style={{ margin: 0 }}>{message}</p>}
    </section>
  );
}

/**
 * Runs on every page while signed in: when a student who shares edits their
 * timetable, the shared copy is updated (only room, time and teacher).
 */
export function RoomShareAgent({ signedIn }: { signedIn: boolean }) {
  const [slots] = useTimetable();
  const [share] = useLocalStorageState<'' | Campus>(SHARE_KEY, '', isShare);
  useEffect(() => {
    if (!signedIn || !share) return;
    const shareable = roomsFromTimetable(slots);
    const hash = JSON.stringify([share, shareable]);
    if (window.localStorage.getItem(SHARED_HASH_KEY) === hash) return;
    const timer = window.setTimeout(() => {
      fetch('/api/rooms/mine', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ campus: share, slots: shareable }) })
        .then(res => { if (res.ok) window.localStorage.setItem(SHARED_HASH_KEY, hash); })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [signedIn, share, slots]);
  return null;
}
