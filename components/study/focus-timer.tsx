'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, Flame, Pause, Play, RotateCcw } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { RankQuests } from './rank-quests';
import { STUDY_LOG_KEY, formatMinutes, logSession, minutesBySubject, streak, type StudySession } from '@/lib/study/focus.mjs';

const RUN_KEY = 'jt-focus-running';
const PRESETS = [
  { label: '25 / 5', focus: 25, rest: 5 },
  { label: '50 / 10', focus: 50, rest: 10 },
  { label: '90 / 15', focus: 90, rest: 15 },
] as const;

type Run = { subject: string; phase: 'focus' | 'break'; minutes: number; rest: number; endAt: number | null; leftMs: number };
const isRun = (v: unknown): v is Run | null => v === null || (!!v && typeof v === 'object' && 'phase' in v);
const isLog = (v: unknown): v is StudySession[] => Array.isArray(v);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.25 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.25);
      osc.stop(ctx.currentTime + i * 0.25 + 0.55);
    });
  } catch { /* no audio */ }
}

function notify(text: string) {
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('JIIT Toppers', { body: text, icon: '/pwa/icon-192' }); } catch { /* blocked */ }
}

/** A focus timer that logs study time per subject (saved to the account when signed in). */
export function FocusTimer() {
  const [log, setLog] = useLocalStorageState<StudySession[]>(STUDY_LOG_KEY, [], isLog);
  const [run, setRun] = useLocalStorageState<Run | null>(RUN_KEY, null, isRun);
  const [subject, setSubject] = useState('');
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>(PRESETS[0]);
  const [now, setNow] = useState(() => Date.now());
  const [canNotify, setCanNotify] = useState<NotificationPermission | 'unsupported'>('default');

  useEffect(() => {
    const timer = window.setTimeout(() => setCanNotify('Notification' in window ? Notification.permission : 'unsupported'), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const left = run ? (run.endAt ? run.endAt - now : run.leftMs) : preset.focus * 60_000;

  useEffect(() => {
    if (!run?.endAt) return;
    const tick = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (run.endAt && t >= run.endAt) {
        chime();
        if (run.phase === 'focus') {
          setLog(prev => logSession(prev, { subject: run.subject, minutes: run.minutes, date: today() }));
          notify(`${run.minutes} minutes of ${run.subject} done. Take a ${run.rest}-minute break.`);
          setRun({ ...run, phase: 'break', endAt: t + run.rest * 60_000, leftMs: run.rest * 60_000 });
        } else {
          notify('Break over. Ready for the next round?');
          setRun(null);
        }
      }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [run, setLog, setRun]);

  useEffect(() => {
    if (!run) return;
    const previous = document.title;
    document.title = `${clock(left)} · ${run.phase === 'focus' ? run.subject : 'Break'}`;
    return () => { document.title = previous; };
  }, [run, left]);

  const day = today();
  const week = useMemo(() => minutesBySubject(log, day, 7), [log, day]);
  const todayTotal = useMemo(() => log.filter(s => s.date === day).reduce((sum, s) => sum + s.minutes, 0), [log, day]);
  const days = useMemo(() => streak(log, day), [log, day]);
  const recent = useMemo(() => [...new Set(log.slice(-30).map(s => s.subject).reverse())].slice(0, 8), [log]);
  const most = week[0]?.minutes ?? 0;

  const start = () => {
    const name = subject.trim() || recent[0] || 'General';
    setNow(Date.now());
    setRun({ subject: name, phase: 'focus', minutes: preset.focus, rest: preset.rest, endAt: Date.now() + preset.focus * 60_000, leftMs: preset.focus * 60_000 });
  };
  const pause = () => run?.endAt && setRun({ ...run, endAt: null, leftMs: run.endAt - Date.now() });
  const resume = () => { if (run && !run.endAt) { setNow(Date.now()); setRun({ ...run, endAt: Date.now() + run.leftMs }); } };
  const stop = () => {
    // Time already studied still counts when a focus round is stopped early.
    if (run?.phase === 'focus') {
      const done = run.minutes - (run.endAt ? run.endAt - Date.now() : run.leftMs) / 60_000;
      if (done >= 5) setLog(prev => logSession(prev, { subject: run.subject, minutes: done, date: today() }));
    }
    setRun(null);
  };

  return (
    <div className="grid grid-2">
      <section className="card stack focus-card focus-week" aria-labelledby="focus-title">
        <h3 id="focus-title">Focus timer</h3>
        {!run ? (
          <>
            <label className="field">
              <span>What are you studying?</span>
              <input className="input" list="focus-subjects" value={subject} onChange={e => setSubject(e.target.value)} placeholder={recent[0] ?? 'e.g. Data Structures'} maxLength={60} />
              <datalist id="focus-subjects">{recent.map(s => <option key={s} value={s} />)}</datalist>
            </label>
            <div className="row" style={{ gap: 6 }} role="radiogroup" aria-label="Focus and break length">
              {PRESETS.map(p => <button key={p.label} type="button" role="radio" aria-checked={preset === p} className="chip" data-active={preset === p || undefined} onClick={() => setPreset(p)}>{p.label} min</button>)}
            </div>
          </>
        ) : <p className="small muted" style={{ margin: 0 }}>{run.phase === 'focus' ? <>Studying <strong>{run.subject}</strong></> : 'Break: stand up, drink water, rest your eyes.'}</p>}
        <p className="focus-clock" aria-live="off" role="timer" aria-label={`${clock(left)} left`}>{clock(left)}</p>
        <div className="row" style={{ gap: 8 }}>
          {!run ? <button type="button" className="btn btn-brand" onClick={start}><Play size={16} aria-hidden="true" /> Start</button>
            : run.endAt ? <button type="button" className="btn btn-secondary" onClick={pause}><Pause size={16} aria-hidden="true" /> Pause</button>
            : <button type="button" className="btn btn-brand" onClick={resume}><Play size={16} aria-hidden="true" /> Resume</button>}
          {run && <button type="button" className="btn btn-ghost" onClick={stop}><RotateCcw size={16} aria-hidden="true" /> Stop</button>}
        </div>
        {canNotify === 'default' && (
          <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={async () => setCanNotify(await Notification.requestPermission())}>
            <Bell size={14} aria-hidden="true" /> Notify me when time&apos;s up
          </button>
        )}
        <p className="tiny muted" style={{ margin: 0 }}>Keeps running if you switch tabs. A round stopped after 5 minutes still counts.</p>
      </section>
      <section className="card stack focus-week" aria-labelledby="focus-week">
        <h3 id="focus-week">This week</h3>
        <dl className="focus-stats">
          <div><dt className="small muted">Today</dt><dd>{formatMinutes(todayTotal)}</dd></div>
          <div><dt className="small muted">Streak</dt><dd><Flame size={18} aria-hidden="true" /> {days} {days === 1 ? 'day' : 'days'}</dd></div>
        </dl>
        {week.length === 0 ? <p className="small muted">Finish a focus round to start your log.</p> : (
          <ul className="focus-bars">
            {week.map(row => (
              <li key={row.subject}>
                <span className="truncate">{row.subject}</span>
                <span className="focus-bar" aria-hidden="true"><span style={{ width: `${(row.minutes / most) * 100}%` }} /></span>
                <span className="small muted">{formatMinutes(row.minutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <RankQuests log={log} today={day} />
    </div>
  );
}
