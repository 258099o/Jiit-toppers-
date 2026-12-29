import type { Metadata } from 'next';
import { PortalGate } from '@/components/portal/portal-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';

export const metadata: Metadata = {
  title: 'My JIIT',
  description: 'Connect your JIIT student portal, or import a page from it, to see attendance with skip-or-attend advice, your datesheet and semester results in one place.',
  robots: { index: false },
};

export const dynamic = 'force-dynamic';

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ connect?: string; shared?: string | string[] }> }) {
  const [viewer, { connect, shared }] = await Promise.all([getViewer(), searchParams]);
  const user = viewer.user;
  const account = user ? { firstName: user.name?.trim().split(/\s+/)[0] ?? null, branch: user.branch?.name ?? null, semester: user.currentSemester ?? null } : null;
  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="My JIIT"
        lead="Your attendance, results and datesheet in one place."
      />
      <PortalGate account={account} openConnect={connect === '1'} shared={typeof shared === 'string' ? shared : undefined} />
    </div>
  );
}
