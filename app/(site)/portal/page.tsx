import type { Metadata } from 'next';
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
        eyebrow="My JIIT"
        title={<>Your portal, <span className="grad-text">made readable</span></>}
        lead="Live attendance with how many classes you can miss, your exam datesheet and every semester's SGPA, pulled from the official student portal when you ask."
      />
      <PortalGate />
    </div>
  );
}
