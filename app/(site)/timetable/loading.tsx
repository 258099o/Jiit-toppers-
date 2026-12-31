import { PageSkeleton, PanelSkeleton, TabsSkeleton } from '@/components/ui/page-skeleton';
import { Skeleton } from '@/components/ui/display';

export default function Loading() {
  return (
    <PageSkeleton name="Timetable" title="Timetable" lead="What's on now, what's next, and in which room.">
      <p className="saved-where small" aria-hidden="true"><Skeleton width={15} height={15} /> <span className="ghost-text">Your timetable is saved to your account and shows on every device you sign in on.</span></p>
      <TabsSkeleton labels={['Today', 'Week & edit']}>
        <div className="stack">
          <PanelSkeleton phone={178} wide={140} />
          <PanelSkeleton phone={426} wide={326} lines={6} />
        </div>
      </TabsSkeleton>
      <PanelSkeleton phone={127} wide={120} lines={1} />
      <PanelSkeleton phone={491} wide={299} lines={5} />
      <PanelSkeleton phone={476} wide={430} lines={6} />
    </PageSkeleton>
  );
}
