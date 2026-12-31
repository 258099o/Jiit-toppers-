import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DiscussionForm } from '@/components/community/discussion-form';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { tagList } from '@/lib/validation/platform.mjs';

export const metadata: Metadata = {
  ...pageMetadata({ path: '/community/new', title: 'Start a thread', description: 'Ask JIIT students a question, or start a discussion about a subject, a project or a resource.' }),
  robots: { index: false },
};
export const dynamic = 'force-dynamic';

export default async function NewThreadPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const [viewer, { tag }] = await Promise.all([getViewer(), searchParams]);
  const parsed = tagList.safeParse(typeof tag === 'string' && tag ? [tag] : []);
  const startTags = parsed.success ? parsed.data : [];
  return (
    <div className="container container-narrow stack stack-lg">
      <Link href="/community" className="link-arrow small on-sky"><ArrowLeft size={14} aria-hidden="true" /> Back to community</Link>
      <PageHeader title="Start a thread" lead="Ask a question or start a campus conversation. Your name is shown with your post." />
      {viewer.user ? <div className="card"><DiscussionForm startTags={startTags} /></div> : <ViewerGate viewer={viewer} next={startTags.length ? `/community/new?tag=${encodeURIComponent(startTags[0])}` : '/community/new'} feature="posts" action="write a post" />}
    </div>
  );
}
