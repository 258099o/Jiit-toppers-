import type { Metadata } from 'next';
import { CalendarClock, CalendarDays, Download, ListTodo, Sparkles, Layers, Timer } from 'lucide-react';
import { Countdown } from '@/components/exams/countdown';
import { RevisionPlanner } from '@/components/exams/revision-planner';
import { ExamSchedulePlanner } from '@/components/exam-schedule-planner';
import { OfficialJiitLinks } from '@/components/official-jiit-links';
import { StudyPlanner } from '@/components/study-planner';
import { EmptyState, PageHeader, SourceLine, TrustBadge, formatDate, hostOf } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { ExamDay, FocusTimer, Flashcards } from '@/components/lazy-panels';
import { getViewer } from '@/lib/auth/viewer';
import { loadPublishedExams } from '@/lib/server/exams';

export const metadata: Metadata = {
  title: 'Exams',
  description: 'Published JIIT exam dates with countdowns, your own exam planner, a spaced revision planner and study tasks.',
};
export const dynamic = 'force-dynamic';

const TABS = ['schedule', 'mine', 'revision', 'planner', 'focus', 'cards'] as const;
type Tab = (typeof TABS)[number];

export default async function ExamsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'schedule';
  const viewer = await getViewer();
  const semester = viewer.user?.currentSemester ?? undefined;
  const exams = await loadPublishedExams(semester);
  const feed = `/api/exams/calendar${semester ? `?semester=${semester}` : ''}`;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Exams"
        lead="Exam dates, countdowns and revision plans."
        actions={exams && exams.length > 0 ? <a href={feed} className="btn btn-secondary" download><Download size={16} aria-hidden="true" /> Add to calendar (.ics)</a> : undefined}
      />

      <UrlTabs<Tab>
        idPrefix="exams"
        label="Exam sections"
        initial={initial}
        options={[
          { value: 'schedule', label: 'Published dates', icon: <CalendarDays size={15} /> },
          { value: 'mine', label: 'My exams', icon: <CalendarClock size={15} /> },
          { value: 'revision', label: 'Revision plan', icon: <Sparkles size={15} /> },
          { value: 'planner', label: 'Study tasks', icon: <ListTodo size={15} /> },
          { value: 'focus', label: 'Focus timer', icon: <Timer size={15} /> },
          { value: 'cards', label: 'Flashcards', icon: <Layers size={15} /> },
        ]}
        panels={{
          schedule: <PublishedSchedule exams={exams} semester={semester} />,
          mine: <div className="stack"><ExamDay /><div className="legacy-ui"><ExamSchedulePlanner /></div></div>,
          revision: <RevisionPlanner />,
          planner: <div className="legacy-ui"><StudyPlanner /></div>,
          focus: <FocusTimer />,
          cards: <Flashcards />,
        }}
      />

      <OfficialJiitLinks section="exams" title="Official exam sources" />
    </div>
  );
}

type Exams = NonNullable<Awaited<ReturnType<typeof loadPublishedExams>>>;

function PublishedSchedule({ exams, semester }: { exams: Exams | null; semester?: number }) {
  if (!exams) {
    return (
      <EmptyState icon={CalendarDays} title="Published exam dates are unavailable" description="The exam database is not reachable on this deployment. Use “My exams” to keep your own dates, and check the official JIIT notices below." />
    );
  }
  if (exams.length === 0) {
    return (
      <EmptyState icon={CalendarDays} title="No upcoming exams published yet" description={`Moderators publish dates only after the official notice is out${semester ? ` (showing semester ${semester} and all-semester exams)` : ''}. Add your own in “My exams” meanwhile.`} />
    );
  }
  return (
    <ul className="list card" style={{ padding: '4px 18px' }}>
      {exams.map(exam => (
        <li key={exam.id} className="list-item" style={{ alignItems: 'flex-start' }}>
          {exam.startsAt ? <Countdown to={exam.startsAt.toISOString()} /> : <span className="countdown-chip">TBA</span>}
          <div className="list-item-body stack stack-sm">
            <div className="row" style={{ gap: 8 }}>
              <span className="list-item-title">{exam.title}</span>
              <span className="badge">{exam.type.replace('_', ' ')}</span>
              <TrustBadge trust={exam.trust} />
            </div>
            <div className="list-item-meta">
              {[exam.subjectLabel, exam.semester ? `Semester ${exam.semester}` : null, exam.startsAt ? formatDate(exam.startsAt, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Date to be announced', exam.room].filter(Boolean).join(' · ')}
            </div>
            {exam.syllabus && <details className="small"><summary>Syllabus</summary><p className="muted" style={{ whiteSpace: 'pre-line' }}>{exam.syllabus}</p></details>}
            {exam.sourceUrl && <SourceLine label={hostOf(exam.sourceUrl)} href={exam.sourceUrl} checkedAt={exam.sourceCheckedAt} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
