'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck2, ListPlus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { buildRevisionPlan } from '@/lib/revision-plan.mjs';

const TASKS_KEY = 'jiit-toppers:study-tasks:v1';
const TASKS_EVENT = 'jiit-toppers:study-tasks-changed';
const MAX_TASKS = 100;

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const REASONS: Record<string, string> = {
  NO_TOPICS: 'Add at least one topic, one per line.',
  INVALID_DATE: 'Choose a valid start date and exam date.',
  TOO_CLOSE: 'Leave at least two days between the start date and the exam.',
};

/** Builds a spaced-revision schedule and can copy it into the on-device study task list. */
export function RevisionPlanner() {
  const toast = useToast();
  const [subject, setSubject] = useState('');
  const [topics, setTopics] = useState('');
  const [start, setStart] = useState(() => localDate());
  const [exam, setExam] = useState(() => localDate(10));

  const plan = useMemo(
    () => buildRevisionPlan({ topics: topics.split('\n'), startDate: start, examDate: exam }),
    [topics, start, exam],
  );
  const showResult = topics.trim().length > 0;

  const addToTasks = () => {
    if (!plan.ok) return;
    let existing: unknown[] = [];
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(TASKS_KEY) ?? '[]');
      existing = Array.isArray(parsed) ? parsed : [];
    } catch {
      existing = [];
    }
    const prefix = subject.trim() ? `${subject.trim()}: ` : '';
    const created = new Date().toISOString();
    const fresh = plan.days.flatMap(day => day.items.map(item => ({
      id: crypto.randomUUID(),
      title: `${prefix}${item.kind === 'review' ? 'Review ' : item.kind === 'learn' ? 'Study ' : ''}${item.topic}`.slice(0, 120),
      dueDate: day.date,
      completed: false,
      createdAt: created,
    })));
    const room = MAX_TASKS - existing.length;
    if (room <= 0) {
      toast.error('Your study list is full (100 tasks). Clear finished tasks first.');
      return;
    }
    try {
      window.localStorage.setItem(TASKS_KEY, JSON.stringify([...existing, ...fresh.slice(0, room)]));
      window.dispatchEvent(new Event(TASKS_EVENT));
      toast.success(fresh.length > room ? `Added ${room} of ${fresh.length} tasks (list limit reached).` : `Added ${fresh.length} tasks to your study plan.`);
    } catch {
      toast.error('This browser blocked saving. Check storage permissions.');
    }
  };

  return (
    <div className="grid grid-2">
      <div className="card stack">
        <div className="card-head"><div><h3>Spaced revision plan</h3><p>Spread topics before the exam with reviews 1, 3 and 7 days later.</p></div></div>
        <label className="field"><span>Subject (optional)</span><input className="input" value={subject} onChange={e => setSubject(e.target.value)} maxLength={60} placeholder="e.g. Data Structures" /></label>
        <label className="field"><span>Topics, one per line</span><textarea className="input" rows={6} value={topics} onChange={e => setTopics(e.target.value)} placeholder={'Arrays and strings\nLinked lists\nTrees\nGraphs'} /></label>
        <div className="form-grid two">
          <label className="field"><span>Start on</span><input className="input" type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
          <label className="field"><span>Exam date</span><input className="input" type="date" value={exam} onChange={e => setExam(e.target.value)} /></label>
        </div>
      </div>
      <div className="card stack" aria-live="polite">
        <div className="row-between">
          <h3 className="row"><CalendarCheck2 size={18} aria-hidden="true" /> Your schedule</h3>
          {plan.ok && <Button variant="soft" size="sm" onClick={addToTasks}><ListPlus size={15} aria-hidden="true" /> Add to study tasks</Button>}
        </div>
        {!showResult ? (
          <p className="muted small"><Sparkles size={14} aria-hidden="true" /> Add topics to generate a day-by-day plan. Nothing is saved until you add it to your tasks.</p>
        ) : !plan.ok ? (
          <p className="text-warning small">{REASONS[plan.reason]}</p>
        ) : (
          <ol className="list" style={{ maxHeight: 420, overflowY: 'auto' }}>
            {plan.days.map(day => (
              <li key={day.date} className="list-item" style={{ alignItems: 'flex-start' }}>
                <span className="countdown-chip">{new Date(`${day.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                <div className="list-item-body">
                  {day.items.map((item, index) => (
                    <div key={index} className="small">
                      <span className={`badge ${item.kind === 'learn' ? 'badge-accent' : item.kind === 'review' ? '' : 'badge-warm'}`} style={{ marginRight: 6 }}>{item.kind === 'learn' ? 'Study' : item.kind === 'review' ? 'Review' : 'Mock'}</span>
                      {item.topic}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
