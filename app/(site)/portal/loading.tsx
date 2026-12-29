import { PageSkeleton, PanelSkeleton } from '@/components/ui/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton name="My JIIT" title="My JIIT" lead="Your attendance, results and datesheet in one place.">
      <PanelSkeleton phone={143} wide={116} lines={2} />
      <PanelSkeleton phone={307} wide={230} lines={4} />
      <PanelSkeleton phone={351} wide={362} lines={5} />
      <PanelSkeleton phone={169} wide={170} />
    </PageSkeleton>
  );
}
