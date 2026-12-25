import { pageMetadata } from '@/lib/site/seo';

import type { Metadata } from 'next';
import Link from 'next/link';
import { BriefcaseBusiness, Building2 } from 'lucide-react';
import { PlacementsAnalytics } from '@/components/lazy-panels';
import { InterviewExperiencesSection } from '@/components/careers/interview-experiences';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { loadApprovedExperiences } from '@/lib/server/careers';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/placements',
    title: 'JIIT Placements: batch statistics and interview experiences',
    description: 'JIIT placement statistics by graduating batch, package tiers, year-by-year trends and interview experiences.',
  }),
};

export const dynamic = 'force-dynamic';

/** Placements live in the Campus group in the upper navigation bar and as a tab on /campus. */
export default async function PlacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim().slice(0, 80) || undefined;

  const [viewer, experiences] = await Promise.all([
    getViewer(),
    loadApprovedExperiences(query),
  ]);

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Placements"
        lead="Graduating batch packages, NIRF trends and student interview experiences."
        actions={
          <>
            <Link href="/careers?tab=applications" className="btn btn-brand">
              <BriefcaseBusiness size={16} aria-hidden="true" /> Track applications
            </Link>
            <Link href="/campus?tab=placements" className="btn btn-secondary">
              <Building2 size={16} aria-hidden="true" /> View in Campus
            </Link>
          </>
        }
      />

      <PlacementsAnalytics />

      <section className="stack" aria-label="Interview experiences">
        <h2 className="h4 section-plaque">Interview experiences</h2>
        <InterviewExperiencesSection
          experiences={experiences}
          query={query}
          viewer={viewer}
          searchAction="/placements"
          gateNext="/placements"
        />
      </section>
    </div>
  );
}
