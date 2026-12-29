import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ContentManager, type ContentRow } from '@/components/admin/content-manager';
import { PeopleManager } from '@/components/admin/people';
import { SiteHealth } from '@/components/admin/site-health';
import { CabinQueue, ExperienceQueue, ReportQueue, type CabinRow, type ExperienceRow, type ReportRow } from '@/components/admin/moderation-queues';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { LoadingBlock, PageHeader } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import { getViewer } from '@/lib/auth/viewer';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { findPeople, type PersonRow } from '@/lib/server/people';
import { CONTENT_KINDS, type ContentKind } from '@/lib/site/admin-fields';

export const metadata: Metadata = { title: 'Moderation', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Tab = 'reports' | 'experiences' | 'cabins' | 'people' | 'health' | ContentKind;
const iso = (value: Date | null | undefined) => (value ? value.toISOString() : null);
const excerpt = (text: string) => (text.length > 400 ? `${text.slice(0, 400)}…` : text);

async function loadQueues() {
  const [reports, experiences, cabins, liveCabins] = await Promise.all([
    prisma.discussionReport.findMany({
      where: { resolvedAt: null },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: {
        id: true, reason: true, createdAt: true,
        reporter: { select: { name: true } },
        discussion: { select: { id: true, title: true, body: true, isHidden: true } },
        reply: { select: { id: true, body: true, isHidden: true, discussionId: true } },
      },
    }),
    prisma.placementExperience.findMany({
      where: { isApproved: false, reviewedAt: null },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, title: true, content: true, role: true, year: true, createdAt: true, company: { select: { name: true } }, author: { select: { name: true } } },
    }),
    prisma.teacherCabin.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, campus: true, teacherKey: true, teacherName: true, cabin: true, createdAt: true, showCredit: true, submitter: { select: { name: true } } },
    }),
    prisma.teacherCabin.findMany({ where: { status: 'APPROVED' }, take: 500, select: { campus: true, teacherKey: true, cabin: true } }),
  ]);
  const shown = new Map(liveCabins.map(c => [`${c.campus}|${c.teacherKey}`, c.cabin]));
  const cabinRows: CabinRow[] = cabins.map(c => ({ id: c.id, campus: c.campus, teacherName: c.teacherName, cabin: c.cabin, current: shown.get(`${c.campus}|${c.teacherKey}`) ?? null, createdAt: c.createdAt.toISOString(), submitterName: c.submitter.name, showCredit: c.showCredit }));
  const reportRows: ReportRow[] = reports.flatMap((report): ReportRow[] => {
    const base = { id: report.id, reason: report.reason, createdAt: report.createdAt.toISOString(), reporterName: report.reporter.name };
    if (report.reply) return [{ ...base, target: { type: 'REPLY' as const, id: report.reply.id, threadId: report.reply.discussionId, excerpt: excerpt(report.reply.body), isHidden: report.reply.isHidden } }];
    if (report.discussion) return [{ ...base, target: { type: 'DISCUSSION' as const, id: report.discussion.id, threadId: report.discussion.id, excerpt: excerpt(`${report.discussion.title}\n\n${report.discussion.body}`), isHidden: report.discussion.isHidden } }];
    return [];
  });
  const experienceRows: ExperienceRow[] = experiences.map(item => ({ id: item.id, title: item.title, content: item.content, role: item.role, year: item.year, createdAt: item.createdAt.toISOString(), company: item.company.name, authorName: item.author?.name ?? null }));
  return { reportRows, experienceRows, cabinRows };
}

/** Rows are serialised to plain strings so they can cross into the client editor. */
function serialise(rows: Record<string, unknown>[]): ContentRow[] {
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : (value as string | number | null)])) as ContentRow);
}

async function loadContent(): Promise<Record<ContentKind, ContentRow[]>> {
  const opts = { orderBy: { updatedAt: 'desc' as const }, take: 100 };
  const [announcements, events, clubs, opportunities, exams] = await Promise.all([
    prisma.announcement.findMany({ ...opts, select: { id: true, title: true, content: true, subjectLabel: true, sourceUrl: true, trust: true, status: true, updatedAt: true } }),
    prisma.campusEvent.findMany({ ...opts, select: { id: true, title: true, description: true, category: true, startsAt: true, endsAt: true, venue: true, sourceUrl: true, trust: true, status: true, updatedAt: true } }),
    prisma.club.findMany({ ...opts, select: { id: true, name: true, category: true, description: true, websiteUrl: true, instagramUrl: true, sourceUrl: true, trust: true, status: true, updatedAt: true } }),
    prisma.opportunity.findMany({ ...opts, select: { id: true, title: true, company: true, kind: true, description: true, eligibility: true, location: true, deadline: true, applyUrl: true, sourceLabel: true, sourceUrl: true, trust: true, status: true, updatedAt: true } }),
    prisma.exam.findMany({ ...opts, select: { id: true, title: true, type: true, subjectLabel: true, semester: true, startsAt: true, endsAt: true, room: true, syllabus: true, sourceUrl: true, trust: true, status: true, updatedAt: true } }),
  ]);
  return { announcements: serialise(announcements), events: serialise(events), clubs: serialise(clubs), opportunities: serialise(opportunities), exams: serialise(exams) };
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [viewer, { tab }] = await Promise.all([getViewer(), searchParams]);
  const role = viewer.user?.role;
  const header = <PageHeader title="Moderation" lead="Review reports and submissions. Every action is logged." />;

  if (!viewer.user) return <div className="container stack stack-lg">{header}<ViewerGate viewer={viewer} next="/admin" feature="moderation queue" /></div>;
  if (role !== 'MODERATOR' && role !== 'ADMIN') {
    return (
      <div className="container container-narrow stack stack-lg">
        {header}
        <div className="notice notice-warning" role="status"><ShieldAlert size={16} aria-hidden="true" /><div><strong>Moderators only.</strong><p className="small">Your account doesn&apos;t have moderation access. <Link href="/dashboard">Back to your dashboard</Link>.</p></div></div>
      </div>
    );
  }
  if (!isDatabaseConfigured()) return <div className="container stack stack-lg">{header}<div className="notice notice-warning" role="status"><div><strong>Database not configured.</strong><p className="small">Moderation is unavailable on this deployment.</p></div></div></div>;

  let queues: Awaited<ReturnType<typeof loadQueues>>;
  let content: Record<ContentKind, ContentRow[]> | null = null;
  let people: PersonRow[] = [];
  try {
    queues = await loadQueues();
    if (role === 'ADMIN') [content, people] = await Promise.all([loadContent(), findPeople('')]);
  } catch {
    return <div className="container stack stack-lg">{header}<div className="notice notice-danger" role="alert"><div><strong>The database could not be reached.</strong><p className="small">Try again in a moment.</p></div></div></div>;
  }

  const options: { value: Tab; label: string; count?: number }[] = [
    { value: 'reports', label: 'Reports', count: queues.reportRows.length || undefined },
    { value: 'experiences', label: 'Experiences', count: queues.experienceRows.length || undefined },
    { value: 'cabins', label: 'Cabins', count: queues.cabinRows.length || undefined },
    ...(content ? [{ value: 'people' as const, label: 'People' }, ...(Object.keys(CONTENT_KINDS) as ContentKind[]).map(kind => ({ value: kind, label: CONTENT_KINDS[kind].label as string })), { value: 'health' as const, label: 'Site health' }] : []),
  ];
  const panels = {
    reports: <ReportQueue reports={queues.reportRows} />,
    experiences: <ExperienceQueue experiences={queues.experienceRows} />,
    cabins: <CabinQueue cabins={queues.cabinRows} />,
    people: <PeopleManager initial={people} selfId={viewer.user.id} />,
    // Asks outside services, so it may take a moment and must not hold up the rest.
    ...(content ? { health: <Suspense fallback={<LoadingBlock label="Checking the site…" cards={2} />}><SiteHealth /></Suspense> } : {}),
    ...(content ? Object.fromEntries((Object.keys(CONTENT_KINDS) as ContentKind[]).map(kind => [kind, <ContentManager key={kind} kind={kind} rows={content[kind]} />])) : {}),
  } as Record<Tab, React.ReactNode>;
  const initial = (options.some(option => option.value === tab) ? tab : 'reports') as Tab;

  return (
    <div className="container stack stack-lg">
      {header}
      <p className="small muted on-sky">Shared study resources are reviewed in the <Link href="/vault?tab=browse">Study Vault</Link> moderation view. Files from Google Drive are checked in <Link href="/admin/drive">Drive library</Link>.{role !== 'ADMIN' && ' Publishing campus content requires an admin account.'}</p>
      <UrlTabs<Tab> idPrefix="admin" label="Moderation sections" initial={initial} options={options} panels={panels} />
    </div>
  );
}
