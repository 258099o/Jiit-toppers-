'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { dueReminders } from '@/lib/assistant/reminders.mjs';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { TIMETABLE_KEY } from '@/components/timetable/use-timetable';
import { TASKS_KEY } from '@/lib/client/automation';

const PREF_KEY = 'jiit-toppers:reminders:v1';
const SENT_KEY = 'jiit-toppers:reminders-sent:v1';
const PREF_EVENT = 'jiit-toppers:reminders-changed';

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
    const tick = () => {
      const sent = (readJson(SENT_KEY) as Record<string, number> | null) ?? {};
      const timetable = readJson(TIMETABLE_KEY);
      const exams = readJson(PLANNER_KEY);
      const tasks = readJson(TASKS_KEY);
      const due = dueReminders({
        timetable: Array.isArray(timetable) ? timetable : [],
        exams: Array.isArray(exams) ? exams : [],
        tasks: Array.isArray(tasks) ? tasks : [],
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
      {on && <small className="muted">10 min before class, the night before and an hour before exams, and at 7 pm for tasks due today. Works while the site is open in a tab.</small>}
    </span>
  );
}
