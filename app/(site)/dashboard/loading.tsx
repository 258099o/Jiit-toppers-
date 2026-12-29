import './dashboard.css';
import { PageSkeleton, PanelSkeleton } from '@/components/ui/page-skeleton';
import { Skeleton } from '@/components/ui/display';

export default function Loading() {
  return (
    <PageSkeleton name="your dashboard">
      <div className="tb-hello" aria-hidden="true">
        <div className="tb-hello-text tb-hello-me">
          <Skeleton width={52} height={52} radius={26} />
          <div className="stack stack-sm"><Skeleton width={170} height={20} /><Skeleton width={120} height={14} /></div>
        </div>
      </div>
      <PanelSkeleton phone={440} wide={627} lines={6} />
      <PanelSkeleton phone={166} wide={124} lines={2} />
      <PanelSkeleton phone={758} wide={504} lines={6} />
      <div className="tb-split tb-split-balanced">
        <PanelSkeleton phone={347} wide={588} lines={5} />
        <PanelSkeleton phone={709} wide={588} lines={6} />
      </div>
    </PageSkeleton>
  );
}
