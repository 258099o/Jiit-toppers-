import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MessagesSquare, Upload } from 'lucide-react';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader, formatDate, timeAgo } from '@/components/ui/display';
import { SubjectFiles } from '@/components/vault/subject-files';
import { getViewer } from '@/lib/auth/viewer';
import { listDiscussions } from '@/lib/server/community';
import { loadPublishedExams } from '@/lib/server/exams';
import { prisma } from '@/lib/prisma';
import { loadVaultIndex } from '@/lib/server/vault-index';
import { pageMetadata } from '@/lib/site/seo';
import { branchByCode } from '@/lib/study/branches.mjs';
import { isExamFor, subjectShelf, subjectTag } from '@/lib/vault/query.mjs';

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
  const tag = subjectTag(slug);
  const ask = `/community/new?tag=${encodeURIComponent(tag)}`;
  const [allExams, threads] = await Promise.all([
    loadPublishedExams(),
    listDiscussions({ tag, sort: 'active', page: 1, includeHidden: false }),
  ]);
  const exams = (allExams ?? []).filter(exam => isExamFor(exam.subjectLabel, shelf));
  const facts = [
    shelf.code,
    shelf.semesters.length ? `Semester ${shelf.semesters.join(', ')}` : null,
    shelf.branches.length && shelf.branches.length <= 5 ? shelf.branches.map(code => branchByCode(code)?.short ?? code).join(', ') : null,
    `${shelf.total} ${shelf.total === 1 ? 'file' : 'files'}`,
  ].filter(Boolean);

  return (
    <div className="container stack stack-lg">
      <PageHeader title={shelf.name} lead={facts.join(', ')} actions={<div className="subject-actions">{back}<Link href="/vault?tab=submit" className="btn btn-secondary btn-sm"><Upload size={15} aria-hidden="true" /> Share a file</Link><Link href={user ? ask : `/sign-in?next=${encodeURIComponent(ask)}`} className="btn btn-secondary btn-sm"><MessagesSquare size={15} aria-hidden="true" /> Ask a question</Link></div>} />
      {exams.length > 0 && (
        <section className="card stack stack-sm" aria-labelledby="subject-exams">
          <h2 className="h4" id="subject-exams">Coming exams</h2>
          <ul className="list">
            {exams.map(exam => (
              <li key={exam.id} className="list-item">
                <div className="list-item-body">
                  <div className="list-item-title">{exam.title}</div>
                  <div className="list-item-meta">{formatDate(exam.startsAt, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{exam.room && `, ${exam.room}`}</div>
                  {exam.syllabus && <p className="small" style={{ whiteSpace: 'pre-line', margin: '6px 0 0' }}>{exam.syllabus}</p>}
                  {exam.sourceUrl && <a className="small" href={exam.sourceUrl} target="_blank" rel="noopener noreferrer">See the notice</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <SubjectFiles key={slug} shelf={shelf} voted={voted} canVote={Boolean(user)} />
      {threads && threads.items.length > 0 && (
        <section className="card stack stack-sm" aria-labelledby="subject-threads">
          <div className="widget-head"><h2 id="subject-threads">Questions from students</h2><Link href={`/community?tag=${encodeURIComponent(tag)}`} className="small">See all {threads.total}</Link></div>
          <ul className="list">
            {threads.items.slice(0, 5).map(thread => (
              <li key={thread.id} className="list-item">
                <div className="list-item-body">
                  <Link href={`/community/${thread.id}`} className="list-item-title">{thread.title}</Link>
                  <div className="list-item-meta">{thread._count.replies} {thread._count.replies === 1 ? 'reply' : 'replies'}, active {timeAgo(thread.lastActivityAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
