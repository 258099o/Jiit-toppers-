import type { Metadata } from 'next';
import { HackathonDashboard } from '@/components/lazy-panels';
import { PageHeader } from '@/components/ui/display';
import { pageMetadata } from '@/lib/site/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/hackathons',
    title: 'Hackathons at JIIT Noida',
    description: 'Find verified hackathons for JIIT students, explore upcoming events, registration deadlines, tracks and official links.',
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
