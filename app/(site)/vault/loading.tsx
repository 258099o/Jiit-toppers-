'use client';

import '@/components/vault/subject-card.css';
import '@/components/study/workbench.css';
import './vault.css';
import { usePathname } from 'next/navigation';
import { PageSkeleton, PanelSkeleton, TabsSkeleton } from '@/components/ui/page-skeleton';
import { Skeleton } from '@/components/ui/display';

/** This file also covers the subject pages below /vault, which have no tabs. */
export default function Loading() {
  const pathname = usePathname();
  if (pathname !== '/vault') {
    return (
      <PageSkeleton name="subject files" trail={['Study Vault', 'Subject files']} title="Subject files" lead="Course code, semester, branches and files" action>
        <PanelSkeleton phone={300} wide={260} lines={5} />
        <PanelSkeleton phone={420} wide={360} lines={8} />
      </PageSkeleton>
    );
  }
  return (
    <PageSkeleton name="Study Vault" title="Study Vault" lead="1,000 notes, past papers and lab files for JIIT Noida." action>
      <TabsSkeleton labels={['Subjects', 'All files', 'Past papers', 'Shared by students']}>
        <div className="stack stack-lg">
          <PanelSkeleton phone={269} wide={222} />
          <Skeleton width={220} height={32} />
          <ul className="subject-grid">{Array.from({ length: 10 }, (_, index) => <li key={index}><Skeleton height={205} /></li>)}</ul>
          <PanelSkeleton phone={250} wide={230} lines={5} />
        </div>
      </TabsSkeleton>
    </PageSkeleton>
  );
}
