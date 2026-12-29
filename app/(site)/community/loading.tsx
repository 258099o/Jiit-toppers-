'use client';

import { usePathname } from 'next/navigation';
import { PageSkeleton, PanelSkeleton } from '@/components/ui/page-skeleton';
import { Skeleton } from '@/components/ui/display';

/** This file also covers threads, the new-thread form and profiles below /community. */
export default function Loading() {
  const pathname = usePathname();
  if (pathname !== '/community') {
    return (
      <PageSkeleton name="discussion">
        <Skeleton width={170} height={24} />
        <PanelSkeleton phone={260} wide={230} lines={5} />
        <PanelSkeleton phone={220} wide={200} lines={4} />
      </PageSkeleton>
    );
  }
  return (
    <PageSkeleton name="Community" title="Community" lead="Ask questions, answer others and find teammates." action>
      <div className="stack" aria-hidden="true">
        <Skeleton height={46} radius={10} />
        <div className="row-between"><Skeleton height={40} width="min(100%, 460px)" /><Skeleton height={46} width="min(100%, 300px)" /></div>
      </div>
      <div className="community-layout">
        <div className="stack stack-sm">{[0, 1, 2].map(key => <PanelSkeleton key={key} phone={157} wide={118} lines={2} />)}</div>
        <div className="stack"><PanelSkeleton phone={202} wide={216} /><PanelSkeleton phone={300} wide={316} lines={5} /></div>
      </div>
    </PageSkeleton>
  );
}
