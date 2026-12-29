import { PageSkeleton, PanelSkeleton, TabsSkeleton } from '@/components/ui/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton name="Academics" title="Academics" lead="Your grades, SGPA and CGPA, tracked and predicted from your JIIT record." action>
      <TabsSkeleton labels={['CGPA predictor', 'Records & tools']}>
        <div className="stack">
          <PanelSkeleton phone={356} wide={184} lines={4} />
          <PanelSkeleton phone={254} wide={222} lines={4} />
          <PanelSkeleton phone={212} wide={436} lines={2} />
        </div>
      </TabsSkeleton>
    </PageSkeleton>
  );
}
