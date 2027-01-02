import { PageSkeleton, PanelSkeleton, TabsSkeleton } from '@/components/ui/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton name="Timetable">
      <TabsSkeleton labels={['Today', 'Week', 'Customize']}>
        <div className="stack">
          <PanelSkeleton phone={160} wide={140} />
          <PanelSkeleton phone={360} wide={280} lines={5} />
        </div>
      </TabsSkeleton>
    </PageSkeleton>
  );
}
