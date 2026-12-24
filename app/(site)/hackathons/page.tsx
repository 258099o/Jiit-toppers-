import { redirect } from 'next/navigation';

/** Hackathons moved into Campus, next to events and clubs. */
export default async function HackathonsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  redirect(`/campus?tab=hackathons${typeof q === 'string' && q ? `&q=${encodeURIComponent(q.slice(0, 80))}` : ''}`);
}
