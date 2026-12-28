import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { pageMetadata } from '@/lib/site/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/placements',
    title: 'Placements at JIIT Noida',
    description: 'Explore JIIT placement trends, graduating-batch statistics, packages and student-shared interview experiences.',
  }),
};

export const dynamic = 'force-dynamic';

/** Placements now live directly inside Campus -> Placements (`/campus?tab=placements`). */
export default async function PlacementsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === 'string' && q.trim() ? `&q=${encodeURIComponent(q.trim().slice(0, 80))}` : '';
  redirect(`/campus?tab=placements${query}`);
}
