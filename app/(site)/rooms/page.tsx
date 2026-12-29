import './rooms.css';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import { DoorOpen, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { FreeRoomsView, ShareRoomsCard, TeacherFinder } from '@/components/rooms/rooms-board';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/rooms',
    title: 'JIIT Free Rooms: empty classrooms right now',
    description: 'Find empty classrooms at JIIT Noida to study in right now, and where a teacher is teaching, from timetables students share.',
  }),
};
export const dynamic = 'force-dynamic';

const TABS = ['rooms', 'teachers'] as const;
type Tab = (typeof TABS)[number];

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab }, viewer] = await Promise.all([searchParams, getViewer()]);
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'rooms';

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Free rooms"
        lead="Empty classrooms to study in, and where a teacher is teaching."
      />
      <UrlTabs<Tab>
        idPrefix="rooms"
        label="Free rooms views"
        initial={initial}
        options={[
          { value: 'rooms', label: 'Free rooms', icon: <DoorOpen size={15} /> },
          { value: 'teachers', label: 'Find a teacher', icon: <UserRound size={15} /> },
        ]}
        panels={{ rooms: <FreeRoomsView />, teachers: <TeacherFinder /> }}
      />
      <ShareRoomsCard signedIn={viewer.state === 'signed-in'} />
    </div>
  );
}
