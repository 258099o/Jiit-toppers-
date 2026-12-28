'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, BookOpenCheck, CalendarClock, CheckCircle2, Sparkles } from 'lucide-react';
import { addTasks, revisionPlanNow, useDailyBrief } from '@/lib/client/automation';
import { ReminderToggle } from '@/components/automation/reminder-agent';

const ICON = { urgent: AlertTriangle, warn: CalendarClock, info: BookOpenCheck, good: CheckCircle2 } as const;

/**
 * "Today", worked out automatically from the student's synced JIIT record,
 * timetable, attendance history, study tasks and Classroom. Nothing to set up
 * beyond connecting the portal once.
 */
export function DailyBrief({ compact = false }: { compact?: boolean }) {
  const { items, ready, planSize } = useDailyBrief();
  const [added, setAdded] = useState<number | null>(null);
  if (!ready) return null;

  const buildPlan = () => setAdded(addTasks(revisionPlanNow()));

  return (
    <section className="card stack brief" aria-labelledby="brief-title">
      <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
        <h2 id="brief-title" className="h4 row" style={{ gap: 8 }}><Sparkles size={18} aria-hidden="true" /> Today, worked out for you</h2>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {planSize > 0 && (
            added === null
              ? <button type="button" className="btn btn-brand btn-sm" onClick={buildPlan}>Build my revision plan ({planSize} sessions)</button>
              : <Link href="/exams?tab=study" className="btn btn-soft btn-sm">{added ? `Added ${added} sessions. See plan` : 'Plan already added. See plan'}</Link>
          )}
          {!compact && <ReminderToggle />}
        </div>
      </div>
      {items.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>
          Nothing needs you right now. <Link href="/portal">Connect your JIIT portal</Link> and add your timetable, and this fills itself with your next class, exams, attendance warnings and what to study.
        </p>
      ) : (
        <ul className="brief-list">
          {items.slice(0, compact ? 3 : 6).map(item => {
            const Icon = ICON[item.tone];
            return (
              <li key={item.id} data-tone={item.tone}>
                <Icon size={16} aria-hidden="true" />
                <Link href={item.href}>{item.text}</Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The revision plan built from the synced datesheet: preview and one tap to add. */
export function AutoRevisionCard() {
  const { ready } = useDailyBrief(false);
  const [added, setAdded] = useState<number | null>(null);
  if (!ready) return null;
  const plan = revisionPlanNow();
  if (!plan.length) {
    return (
      <section className="card stack" aria-labelledby="auto-plan-title">
        <h3 id="auto-plan-title" className="h4 row" style={{ gap: 8 }}><Sparkles size={18} aria-hidden="true" /> Automatic revision plan</h3>
        <p className="small muted" style={{ margin: 0 }}>When your datesheet syncs from <Link href="/portal">My JIIT</Link>, a plan for the next three weeks appears here, with more sessions for the subjects your marks say are weaker.</p>
      </section>
    );
  }
  const days = [...new Set(plan.map(t => t.dueDate))];
  return (
    <section className="card stack" aria-labelledby="auto-plan-title">
      <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
        <h3 id="auto-plan-title" className="h4 row" style={{ gap: 8 }}><Sparkles size={18} aria-hidden="true" /> Your revision plan, from your datesheet</h3>
        {added === null
          ? <button type="button" className="btn btn-brand btn-sm" onClick={() => setAdded(addTasks(plan))}>Add all {plan.length} sessions</button>
          : <span className="badge badge-accent">{added ? `Added ${added} sessions below` : 'Already in your plan'}</span>}
      </div>
      <ol className="auto-plan">
        {days.slice(0, 10).map(day => (
          <li key={day}>
            <strong>{new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</strong>
            <span>{plan.filter(t => t.dueDate === day).map(t => t.title).join(' · ')}</span>
          </li>
        ))}
      </ol>
      <p className="tiny muted" style={{ margin: 0 }}>Weaker subjects (from your marks and past grades) get more sessions; the day before each paper is a final review.</p>
    </section>
  );
}
