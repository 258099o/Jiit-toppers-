import '@/components/calendar/calendar.css';
import { PageSkeleton, PanelSkeleton } from '@/components/ui/page-skeleton';

export default function Loading() {
  return (
    <PageSkeleton name="Academic Calendar" eyebrow="Academic Year 2026–27" title="Academic Calendar" lead="Every JIIT Noida exam window, holiday, deadline, fest and festival in one clean view.">
      <PanelSkeleton phone={108} wide={216} lines={2} />
      <PanelSkeleton phone={1017} wide={1026} lines={10} />
      <div className="cal-bottom-grid">
        <PanelSkeleton phone={569} wide={723} lines={8} />
        <PanelSkeleton phone={312} wide={308} lines={4} />
      </div>
    </PageSkeleton>
  );
}
