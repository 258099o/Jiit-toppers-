import type { Metadata } from 'next';
import { HackathonDashboard } from '@/components/hackathon-dashboard';
import { PageHeader } from '@/components/ui/display';

export const metadata: Metadata = {
  title: 'Hackathons',
  description: 'Hackathons with their official links and dates, filterable by mode and status, with calendar export.',
};

export default async function HackathonsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Hackathons"
        lead="Upcoming hackathons with official links and dates."
      />
      <HackathonDashboard externalQuery={typeof q === 'string' ? q.slice(0, 80) : ''} />
    </div>
  );
}
