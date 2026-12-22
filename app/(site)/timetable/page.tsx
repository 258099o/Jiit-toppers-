import type { Metadata } from 'next';
import { CalendarDays, Clock3, Pencil } from 'lucide-react';
import { EditView, TodayView, WeekView } from '@/components/timetable/timetable-views';
import { PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';

export const metadata: Metadata = {
  title: 'Timetable',
  description: 'Your weekly JIIT class timetable: what is on now, what is next and where, with CSV import and a calendar file to export.',
};

const TABS = ['today', 'week', 'edit'] as const;
type Tab = (typeof TABS)[number];

export default async function TimetablePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'today';

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Timetable"
        title="Know your day before it starts"
        lead="Add your batch's classes once and see what is on now, what comes next and which room it is in. Your timetable is saved in this browser only."
      />
      <UrlTabs<Tab>
        idPrefix="timetable"
        label="Timetable views"
        initial={initial}
        options={[
          { value: 'today', label: 'Today', icon: <Clock3 size={15} /> },
          { value: 'week', label: 'Week', icon: <CalendarDays size={15} /> },
          { value: 'edit', label: 'Edit classes', icon: <Pencil size={15} /> },
        ]}
        panels={{ today: <TodayView />, week: <WeekView />, edit: <EditView /> }}
      />
    </div>
  );
}
