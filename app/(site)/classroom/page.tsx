import type { Metadata } from 'next';
import { Settings2 } from 'lucide-react';
import { ClassroomPanel } from '@/components/classroom/classroom-panel';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { classroomConfig } from '@/lib/server/classroom';

export const metadata: Metadata = {
  title: 'Classroom',
  description: 'Your Google Classroom assignments still to turn in, and your classes’ latest announcements.',
};
export const dynamic = 'force-dynamic';

export default async function ClassroomPage({ searchParams }: { searchParams: Promise<{ classroom?: string }> }) {
  const [viewer, { classroom }] = await Promise.all([getViewer(), searchParams]);
  const user = viewer.state === 'signed-in' ? viewer.user : null;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Classroom"
        lead="Every assignment you still have to turn in, overdue work first, and what your teachers posted last."
      />
      {!user && <ViewerGate viewer={viewer} next="/classroom" feature="Classroom deadlines" />}
      {user && !classroomConfig() && (
        <div className="notice notice-warning" role="status">
          <Settings2 size={18} aria-hidden="true" />
          <div>
            <strong>Google Classroom isn’t switched on for this site yet.</strong>
            <p className="small">The site owner needs a Google OAuth client with the Classroom API enabled. Set <code>GOOGLE_CLASSROOM_CLIENT_ID</code>, <code>GOOGLE_CLASSROOM_CLIENT_SECRET</code> and <code>CLASSROOM_TOKEN_SECRET</code> (see docs/CLASSROOM_SETUP.md). Until then, open your classes on classroom.google.com.</p>
          </div>
        </div>
      )}
      {user && classroomConfig() && <ClassroomPanel notice={classroom} />}
    </div>
  );
}
