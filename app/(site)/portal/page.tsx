import type { Metadata } from 'next';
import { StudentTools } from '@/components/student-tools';
import { PortalGate } from '@/components/portal/portal-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { parseDomains } from '@/lib/auth/college-email.mjs';
import { enrollmentFromEmail } from '@/lib/profile/autofill.mjs';

export const metadata: Metadata = {
  title: 'My JIIT',
  description: 'Connect your JIIT student portal to see live attendance with skip-or-attend advice, your datesheet and semester results in one place.',
  robots: { index: false },
};

export const dynamic = 'force-dynamic';

export default async function PortalPage() {
  const viewer = await getViewer();
  // JIIT student mailboxes are named after the enrollment number.
  const suggestedEnrollment = enrollmentFromEmail(viewer.email, parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS));
  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="My JIIT"
        lead="Live attendance, datesheet and results from the JIIT portal."
      />
      <PortalGate suggestedEnrollment={suggestedEnrollment} />
      <StudentTools topic="portal" title="Other student-made portal apps" />
    </div>
  );
}
