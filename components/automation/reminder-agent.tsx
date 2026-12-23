'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { dueReminders } from '@/lib/assistant/reminders.mjs';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { TIMETABLE_KEY } from '@/components/timetable/use-timetable';
import { TASKS_KEY } from '@/lib/client/automation';
import { currentJiitRecord } from '@/lib/client/jiit-record';
import { ATTENDANCE_HISTORY_KEY } from '@/lib/attendance/history.mjs';
import { closedDates } from '@/lib/attendance/leave-plan.mjs';
import { ACADEMIC_EVENTS, JIIT_HOLIDAYS, calendarEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { FLASHCARDS_KEY, dueCards } from '@/lib/study/leitner.mjs';

const PREF_KEY = 'jiit-toppers:reminders:v1';
const SENT_KEY = 'jiit-toppers:reminders-sent:v1';
const PREF_EVENT = 'jiit-toppers:reminders-changed';
const CLASSROOM_EVERY = 30 * 60_000;

type Assignment = { id: string; title: string; due: string | null; course: string; link: string; state: string };

/** Subjects below the attendance target, from the last My JIIT sync. */
function shortSubjects(): string[] {
  const history = readJson(ATTENDANCE_HISTORY_KEY) as { target?: number } | null;
  const target = typeof history?.target === 'number' ? history.target : 75;
  return (currentJiitRecord()?.attendance?.subjects ?? []).filter(s => s.held && s.attended != null && (s.attended / s.held) * 100 < target).map(s => s.name);
}
const CLOSED = closedDates([...JIIT_HOLIDAYS, ...ACADEMIC_EVENTS.filter(e => e.kind === 'break')]);

const readJson = (key: string): unknown => { try { return JSON.parse(window.localStorage.getItem(key) ?? 'null'); } catch { return null; } };

function subscribe(callback: () => void) {
  window.addEventListener(PREF_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(PREF_EVENT, callback); window.removeEventListener('storage', callback); };
}
const prefSnapshot = () => window.localStorage.getItem(PREF_KEY) === 'on' && 'Notification' in window && Notification.permission === 'granted';

/** Whether reminders are on in this browser. */
export function useRemindersOn() {
  return useSyncExternalStore(subscribe, prefSnapshot, () => false);
}

/**
 * Runs in the background on every page: once a minute, shows a notification
 * for a class about to start, an exam coming up or tasks still open tonight.
 * Only while the site is open in a tab, and only after the student turns it on.
 */
export function ReminderAgent() {
  const on = useRemindersOn();
  useEffect(() => {
    if (!on) return;
    // Classroom deadlines, kept in memory and refreshed every half hour (quietly empty when Classroom isn't connected).
    let assignments: Assignment[] = [];
    let fetchedAt = 0;
    const refreshClassroom = () => {
      if (Date.now() - fetchedAt < CLASSROOM_EVERY) return;
      fetchedAt = Date.now();
      fetch('/api/classroom', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then((body: { status?: string; work?: Assignment[] } | null) => {
        if (body?.status === 'ok' && Array.isArray(body.work)) assignments = body.work;
      }).catch(() => undefined);
    };
    const calendar = calendarEntries();
    const tick = () => {
      refreshClassroom();
      const sent = (readJson(SENT_KEY) as Record<string, number> | null) ?? {};
      const timetable = readJson(TIMETABLE_KEY);
      const exams = readJson(PLANNER_KEY);
      const tasks = readJson(TASKS_KEY);
      const due = dueReminders({
        timetable: Array.isArray(timetable) ? timetable : [],
        exams: Array.isArray(exams) ? exams : [],
        tasks: Array.isArray(tasks) ? tasks : [],
        assignments,
        calendar,
        closed: CLOSED,
        short: shortSubjects(),
        flashcardsDue: (() => { const cards = readJson(FLASHCARDS_KEY); return Array.isArray(cards) ? dueCards(cards, istYmd()).length : 0; })(),
        now: Date.now(),
        sent,
      });
      if (!due.length) return;
      for (const reminder of due) {
        try {
          const note = new Notification(reminder.title, { body: reminder.body, icon: '/pwa/icon-192', tag: reminder.id });
          note.onclick = () => { window.focus(); window.location.assign(reminder.href); };
        } catch { /* the browser refused; try again next minute */ }
        sent[reminder.id] = Date.now();
      }
      // Keep a week of history so nothing repeats, without growing forever.
      const weekAgo = Date.now() - 7 * 86_400_000;
      window.localStorage.setItem(SENT_KEY, JSON.stringify(Object.fromEntries(Object.entries(sent).filter(([, at]) => at > weekAgo))));
    };
    const first = window.setTimeout(tick, 2000);
    const timer = window.setInterval(tick, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [on]);
  return null;
}

/** The switch, shown on the daily brief and in Settings. */
export function ReminderToggle() {
  const on = useRemindersOn();
  const [denied, setDenied] = useState(false);
  const supported = useSyncExternalStore(() => () => {}, () => 'Notification' in window, () => true);
  if (!supported) return null;
  const toggle = async () => {
    if (on) {
      window.localStorage.setItem(PREF_KEY, 'off');
      window.dispatchEvent(new Event(PREF_EVENT));
      return;
    }
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') { setDenied(true); return; }
    window.localStorage.setItem(PREF_KEY, 'on');
    window.dispatchEvent(new Event(PREF_EVENT));
  };
  return (
    <span className="reminder-toggle">
      <button type="button" className="btn btn-soft btn-sm" aria-pressed={on} onClick={toggle}>
        {on ? <Bell size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}
        {on ? 'Reminders on' : 'Remind me'}
      </button>
      {denied && <small className="muted">Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.</small>}
      {on && <small className="muted">Before every class, exam, Classroom deadline, study task and JIIT date (holidays, exam periods, deadlines), plus flashcards to review. Works while the site is open in a tab.</small>}
    </span>
  );
}
