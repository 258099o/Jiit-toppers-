import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MessagesSquare, Upload } from 'lucide-react';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { SubjectFiles } from '@/components/vault/subject-files';
import { getViewer } from '@/lib/auth/viewer';
import { prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { pageMetadata } from '@/lib/site/seo';
import { branchByCode } from '@/lib/study/branches.mjs';
import { subjectShelf } from '@/lib/vault/query.mjs';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const shelf = subjectShelf((await loadVaultIndex()).open, slug);
  // Only subjects anyone can open belong in search results, and only their names.
  if (!shelf) return { title: 'Subject files', robots: { index: false } };
  return pageMetadata({ path: `/vault/subject/${slug}`, title: `${shelf.name} Notes and Past Papers, JIIT`, description: `${shelf.total} files for ${shelf.name} at JIIT Noida: notes, tutorials, past papers and lab files, sorted by type.` });
}

export default async function SubjectPage({ params }: Props) {
  const { slug } = await params;
  const [viewer, index] = await Promise.all([getViewer(), loadVaultIndex()]);
  const user = viewer.user;
  const back = <Link href="/vault" className="btn btn-ghost btn-sm"><ArrowLeft size={15} aria-hidden="true" /> All subjects</Link>;
  const shelf = subjectShelf(user ? index.items : index.open, slug);
  if (!shelf) {
    // Do not reveal whether signing in would show anything; it is the same page either way.
    if (!user) {
      return (
        <div className="container stack stack-lg">
          <PageHeader title="Subject files" actions={back} />
          <ViewerGate viewer={viewer} next={`/vault/subject/${encodeURIComponent(slug)}`} feature="study files" action="open this subject" />
        </div>
      );
    }
    // A missing subject and a library that could not be read are different things.
    if (index.complete) notFound();
    return <div className="container stack stack-lg"><PageHeader title="Subject files" actions={back} /><div className="notice notice-danger" role="alert"><div><strong>The library could not be reached.</strong><p className="small">Try again in a moment.</p></div></div></div>;
  }
  const ids = shelf.groups.flatMap(group => group.items.map(item => item.id));
  const voted = user ? await prisma.vaultVote.findMany({ where: { userId: user.id, itemId: { in: ids } }, select: { itemId: true } }).then(rows => rows.map(row => row.itemId)).catch(() => []) : [];
  const facts = [
    shelf.code,
    shelf.semesters.length ? `Semester ${shelf.semesters.join(', ')}` : null,
    shelf.branches.length && shelf.branches.length <= 5 ? shelf.branches.map(code => branchByCode(code)?.short ?? code).join(', ') : null,
    `${shelf.total} ${shelf.total === 1 ? 'file' : 'files'}`,
  ].filter(Boolean);

  return (
    <div className="container stack stack-lg">
      <PageHeader title={shelf.name} lead={facts.join(', ')} actions={<>{back}<Link href="/vault?tab=submit" className="btn btn-secondary btn-sm"><Upload size={15} aria-hidden="true" /> Share a file</Link><Link href="/community" className="btn btn-secondary btn-sm"><MessagesSquare size={15} aria-hidden="true" /> Ask a question</Link></>} />
      <SubjectFiles key={slug} shelf={shelf} voted={voted} canVote={Boolean(user)} />
    </div>
  );
}
