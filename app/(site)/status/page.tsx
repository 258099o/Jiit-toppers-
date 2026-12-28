import type { Metadata } from 'next';
import { CheckCircle2, CircleSlash, TriangleAlert } from 'lucide-react';
import { PageHeader } from '@/components/ui/display';
import { serviceChecks, type ServiceState } from '@/lib/server/status';
import { pageMetadata } from '@/lib/site/seo';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/status',
    title: 'Status',
    description: 'Whether sign-in, saved data, the JIIT portal, Topper AI and weather are working right now.',
  }),
};
export const dynamic = 'force-dynamic';

const LABEL: Record<ServiceState, string> = { up: 'Working', down: 'Not working', off: 'Not set up' };
const ICON = { up: CheckCircle2, down: TriangleAlert, off: CircleSlash };

export default async function StatusPage() {
  const { at, checks } = await serviceChecks();
  const down = checks.filter(c => c.state === 'down');
  return (
    <div className="container container-narrow stack stack-lg reading-page">
      <PageHeader title="Status" lead={down.length === 0 ? 'Everything that is set up is working.' : `${down.length} ${down.length === 1 ? 'service is' : 'services are'} not working right now.`} />
      <ul className="list card status-list">
        {checks.map(check => {
          const Icon = ICON[check.state];
          return (
            <li key={check.key} className={`list-item status-${check.state}`}>
              <Icon size={18} aria-hidden="true" />
              <div className="list-item-body">
                <span className="list-item-title">{check.name}</span>
                <span className="list-item-meta">{check.detail}</span>
              </div>
              <span className="badge">{LABEL[check.state]}</span>
            </li>
          );
        })}
      </ul>
      <p className="small muted">Checked at {new Date(at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit' })} IST. Checks are repeated at most once a minute. Timetable, mess menu, calendar, planners and flashcards work without any of these.</p>
    </div>
  );
}
