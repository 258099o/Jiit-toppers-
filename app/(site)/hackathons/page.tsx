import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import { HackathonDashboard } from '@/components/lazy-panels';
import { PageHeader } from '@/components/ui/display';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/hackathons',
    title: 'Hackathons for JIIT Students',
    description: 'Admin-verified hackathons submitted by JIIT students: NCR, city filters, team invites and .ics deadlines.',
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
