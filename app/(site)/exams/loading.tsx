import { PageSkeleton, PanelSkeleton, TabsSkeleton } from '@/components/ui/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton name="Exams" title="Exams" lead="Exam dates, countdowns and revision plans.">
      <TabsSkeleton labels={['My exams', 'Study plan', 'Focus']}>
        <div className="stack">
          <PanelSkeleton phone={660} wide={490} lines={8} />
          <PanelSkeleton phone={1070} wide={545} lines={8} />
        </div>
      </TabsSkeleton>
    </PageSkeleton>
  );
}
