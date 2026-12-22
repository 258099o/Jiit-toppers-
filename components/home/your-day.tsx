'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, CalendarCheck, CalendarClock, Clock3, ListTodo } from 'lucide-react';
import { SkeletonCard } from '@/components/ui/display';

// Loaded only for signed-in students, after the page itself.
const NextClassCard = dynamic(() => import('@/components/timetable/next-class-card').then(mod => mod.NextClassCard), { ssr: false, loading: () => <SkeletonCard lines={2} /> });
const LocalExamsWidget = dynamic(() => import('@/components/dashboard/local-widgets').then(mod => mod.LocalExamsWidget), { ssr: false, loading: () => <SkeletonCard lines={2} /> });
const ExamDay = dynamic(() => import('@/components/exams/exam-day').then(mod => mod.ExamDay), { ssr: false });
const ClassroomLeftovers = dynamic(() => import('./classroom-leftovers').then(mod => mod.ClassroomLeftovers), { ssr: false });
const AttendanceAlerts = dynamic(() => import('@/components/attendance/attendance-alerts').then(mod => mod.AttendanceAlerts), { ssr: false, loading: () => <SkeletonCard lines={2} /> });
const LocalTasksWidget = dynamic(() => import('@/components/dashboard/local-widgets').then(mod => mod.LocalTasksWidget), { ssr: false, loading: () => <SkeletonCard lines={2} /> });

function Panel({ title, icon, href, cta, children }: { title: string; icon: React.ReactNode; href: string; cta: string; children: React.ReactNode }) {
  return (
    <section className="card stack stack-sm your-day-panel" aria-label={title}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="h4 row" style={{ margin: 0, gap: 8 }}>{icon} {title}</h2>
        <Link href={href} className="small">{cta} <ArrowRight size={13} aria-hidden="true" /></Link>
      </div>
      {children}
    </section>
  );
}

/** A signed-in student's day: next class, exams coming up, study tasks. Synced with their account. */
export function YourDay() {
  return (
    <div className="stack stack-sm">
    <ExamDay compact />
    <ClassroomLeftovers />
    <div className="your-day">
      <Panel title="Classes" icon={<Clock3 size={17} aria-hidden="true" />} href="/timetable" cta="Timetable"><NextClassCard compact /></Panel>
      <Panel title="Exams" icon={<CalendarClock size={17} aria-hidden="true" />} href="/exams" cta="Planner"><LocalExamsWidget /></Panel>
      <Panel title="Attendance" icon={<CalendarCheck size={17} aria-hidden="true" />} href="/portal" cta="My JIIT"><AttendanceAlerts compact /></Panel>
      <Panel title="Study tasks" icon={<ListTodo size={17} aria-hidden="true" />} href="/exams?tab=planner" cta="Plan"><LocalTasksWidget /></Panel>
    </div>
    </div>
  );
}
