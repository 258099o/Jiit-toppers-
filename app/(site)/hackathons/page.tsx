import type { Metadata } from 'next';
import { HackathonDashboard } from '@/components/lazy-panels';
import { PageHeader } from '@/components/ui/display';
import { pageMetadata } from '@/lib/site/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/hackathons',
    title: 'JIIT Noida Hackathons & Coding Competitions',
    description: 'Upcoming and verified hackathons from Devfolio, Unstop and JIIT students: NCR filters, team invites and .ics deadlines.',
  }),
};
export const dynamic = 'force-dynamic';

/** Hackathons live in the Study group in the upper navigation bar. */
export default async function HackathonsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q.slice(0, 80) : '';

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Hackathons"
        lead="Verified hackathons submitted by students and checked by admins against their official pages."
      />
      <HackathonDashboard externalQuery={query} />
    </div>
  );
}
