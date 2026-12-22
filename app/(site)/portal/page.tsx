import type { Metadata } from 'next';
import { StudentTools } from '@/components/student-tools';
import { PortalGate } from '@/components/portal/portal-gate';
import { PageHeader } from '@/components/ui/display';

export const metadata: Metadata = {
  title: 'My JIIT',
  description: 'Connect your JIIT student portal to see live attendance with skip-or-attend advice, your datesheet and semester results in one place.',
  robots: { index: false },
};

export default function PortalPage() {
  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="My JIIT"
        lead="Live attendance, datesheet and results from the JIIT portal."
      />
      <PortalGate />
      <StudentTools topic="portal" title="Other student-made portal apps" />
    </div>
  );
}
