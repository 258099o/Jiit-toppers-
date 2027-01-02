import './timetable.css';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import { CalendarDays, Clock3 } from 'lucide-react';
import { TodayView, WeekView } from '@/components/timetable/timetable-views';
import { BatchTimetable } from '@/components/timetable/batch-timetable';
import { getViewer } from '@/lib/auth/viewer';
import { RestPlanner, SharedTimetableImport } from '@/components/lazy-panels';
import { UrlTabs } from '@/components/ui/url-tabs';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/timetable',
    title: 'JIIT Timetable: today’s classes, rooms and teachers',
    description: 'Your JIIT Noida class timetable for Sector 62 and 128: what is on now, what is next and in which room, with CSV import and a calendar export.',
  }),
};

const TABS = ['today', 'week'] as const;
type Tab = (typeof TABS)[number];

export default async function TimetablePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab }, { user }] = await Promise.all([searchParams, getViewer()]);
  const initial: Tab = tab === 'week' || tab === 'edit' ? 'week' : 'today';

  return (
    <div className="container stack stack-lg">
      <h1 className="sr-only">Timetable</h1>
      <UrlTabs<Tab>
        idPrefix="timetable"
        label="Timetable views"
        initial={initial}
        options={[
          { value: 'today', label: 'Today', icon: <Clock3 size={15} /> },
          { value: 'week', label: 'Week', icon: <CalendarDays size={15} /> },
        ]}
        panels={{
          today: <TodayView />,
          week: <WeekView />,
        }}
      />
      {user && <BatchTimetable key={user.batch ?? ''} batch={user.batch} />}
      <SharedTimetableImport />
      <RestPlanner />
    </div>
  );
}
