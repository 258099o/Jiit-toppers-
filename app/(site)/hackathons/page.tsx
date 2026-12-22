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
        eyebrow="Hackathons"
        title={<>Find your next <span className="serif grad-text">48 hours</span></>}
        lead="Every listing links to the organiser's official page. Dates change, so confirm on the official site before you register."
      />
      <HackathonDashboard externalQuery={typeof q === 'string' ? q.slice(0, 80) : ''} />
    </div>
  );
}
