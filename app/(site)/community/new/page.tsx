import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DiscussionForm } from '@/components/community/discussion-form';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = { title: 'Start a thread' };
export const dynamic = 'force-dynamic';

export default async function NewThreadPage() {
  const viewer = await getViewer();
  return (
    <div className="container container-narrow stack stack-lg">
      <Link href="/community" className="link-arrow small"><ArrowLeft size={14} aria-hidden="true" /> Back to community</Link>
      <PageHeader title="Ask a question" lead="A clear title gets faster answers. Your name is shown with your post." />
      {viewer.user ? <div className="card"><DiscussionForm /></div> : <ViewerGate viewer={viewer} next="/community/new" feature="posts" action="write a post" />}
    </div>
  );
}
