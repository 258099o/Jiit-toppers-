import type { Metadata } from 'next';
import { SavedWhere } from '@/components/shell/saved-where';
import { CalendarDays, Clock3, Pencil } from 'lucide-react';
import { EditView, TodayView, WeekView } from '@/components/timetable/timetable-views';
import { PageHeader } from '@/components/ui/display';
import { LeavePlanner, RestPlanner, SharedTimetableImport, SkipDayCard } from '@/components/lazy-panels';
import { UrlTabs } from '@/components/ui/url-tabs';

export const metadata: Metadata = {
  title: 'Timetable',
  description: 'Your weekly JIIT class timetable: what is on now, what is next and where, with CSV import and a calendar file to export.',
};

const TABS = ['today', 'week'] as const;
type Tab = (typeof TABS)[number];
const ALIAS: Record<string, Tab> = { edit: 'week' };

export default async function TimetablePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : ALIAS[tab ?? ''] ?? 'today';

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Timetable"
        lead="What's on now, what's next, and in which room."
      />
      <SavedWhere what="Your timetable" />
      <UrlTabs<Tab>
        idPrefix="timetable"
        label="Timetable views"
        initial={initial}
        options={[
          { value: 'today', label: 'Today', icon: <Clock3 size={15} /> },
          { value: 'week', label: 'Week & edit', icon: <CalendarDays size={15} /> },
        ]}
        panels={{ today: <TodayView />, week: <div className="stack stack-lg"><WeekView /><details className="card" open={tab === 'edit'}><summary className="strong"><Pencil size={15} aria-hidden="true" /> Edit classes</summary><div style={{ marginTop: 12 }}><EditView /></div></details></div> }}
      />
      <SharedTimetableImport />
      <SkipDayCard />
      <LeavePlanner />
      <RestPlanner />

    </div>
  );
}
