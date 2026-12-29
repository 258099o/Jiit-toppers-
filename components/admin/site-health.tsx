import { Activity, Gauge, ScrollText } from 'lucide-react';
import { EmptyState, Stat, timeAgo } from '@/components/ui/display';
import { describeAction } from '@/lib/admin/activity.mjs';
import { readFigures } from '@/lib/observability/figures';
import { readJobQueue } from '@/lib/observability/job-queue';
import { slowestRoutes } from '@/lib/observability/shared-metrics.mjs';
import { SLOW_QUERY_MS } from '@/lib/observability/telemetry.mjs';
import { prisma } from '@/lib/prisma';
import { serviceChecks } from '@/lib/server/status';

const STATE = { up: ['Working', 'badge badge-success'], down: ['Not working', 'badge badge-warm'], off: ['Not set up', 'badge'] } as const;
const ms = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`);

const ONE_SERVER = {
  redis_not_configured: 'Shared figures need Redis, which is not set up.',
  redis_unavailable: 'Redis is set up but could not be read, so the shared figures are missing.',
  shared: '',
} as const;

/** For admins: what the site depends on, how fast it answers, and what the team has done. */
export async function SiteHealth() {
  const [{ checks }, figures, jobs, activity] = await Promise.all([
    serviceChecks(),
    readFigures(),
    readJobQueue(),
    prisma.auditEvent.findMany({
      where: { entityType: { not: 'assistant' } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, action: true, entityType: true, metadata: true, createdAt: true, actor: { select: { name: true, email: true } } },
    }).catch(() => null),
  ]);
  const { scope, why, since, answers, failures, cache, database } = figures;
  const shared = scope === 'shared';
  const about = shared ? 'about ' : '';
  const slowest = slowestRoutes(figures.routes);

  return (
    <div className="stack">
      <section className="card stack" aria-labelledby="health-services">
        <div className="widget-head"><h2 id="health-services"><Activity size={18} aria-hidden="true" />What the site depends on</h2></div>
        <ul className="list">
          {checks.map(check => (
            <li key={check.key} className="list-item">
              <div className="list-item-body"><div className="list-item-title">{check.name}</div><div className="list-item-meta">{check.detail}</div></div>
              <span className={STATE[check.state][1]}>{STATE[check.state][0]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack" aria-labelledby="health-speed">
        <div className="widget-head"><h2 id="health-speed"><Gauge size={18} aria-hidden="true" />Speed</h2></div>
        {shared
          ? <p className="small muted">All servers together, over the last 24 hours. Times are estimates, and a server that stops can lose its last half minute.</p>
          : <p className="small muted"><strong>One server only:</strong> the one that made this page, which started {timeAgo(new Date(since))}. Vercel runs several and restarts them often, so use this to spot a problem, not as a total. {ONE_SERVER[why]}</p>}
        <div className="health-stats">
          <Stat label="Usual answer" value={answers.count ? about + ms(answers.p50Ms) : '—'} hint={`${answers.count} answers timed`} />
          <Stat label="Slow answer" value={answers.count ? about + ms(answers.p95Ms) : '—'} hint="1 in 20 is slower" />
          <Stat label="Slowest" value={answers.count ? about + ms(answers.p99Ms) : '—'} hint="1 in 100 is slower" />
          <Stat label="Error rate" value={answers.errorPercent === null ? '—' : `${answers.errorPercent}%`} hint={`${answers.errors} answers failed`} />
          <Stat label="Failures" value={failures} hint="Errors and lost database, pages and browsers included" />
          <Stat label="Database" value={database.count ? about + ms(database.p95Ms) : '—'} hint={`1 in 20 is slower; ${database.slow} over ${ms(SLOW_QUERY_MS)}`} />
          <Stat label="Cache" value={cache.hitPercent === null ? '—' : `${cache.hitPercent}%`} hint={`of ${cache.reads} reads were ready`} />
          <Stat label="Background jobs" value={jobs ? `${jobs.waiting} waiting` : '—'} hint={jobs ? `${jobs.givenUp} failed for good${jobs.scope === 'instance' ? ', on this server' : ''}` : 'The queue could not be read'} />
        </div>
        {slowest.length > 0 && (
          <div className="table-wrap health-table">
            <table className="table">
              <caption className="sr-only">{shared ? 'Slowest addresses in the last 24 hours' : 'Slowest addresses on this server'}</caption>
              <thead><tr><th scope="col">Address</th><th scope="col" className="num">Times</th><th scope="col" className="num">Usual</th><th scope="col" className="num">Slow</th><th scope="col" className="num">Failed</th></tr></thead>
              <tbody>{slowest.map(stats => <tr key={stats.route}><td><code>{stats.route}</code></td><td className="num">{stats.count}</td><td className="num">{ms(stats.p50Ms)}</td><td className="num">{ms(stats.p95Ms)}</td><td className="num">{stats.errors}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack" aria-labelledby="health-activity">
        <div className="widget-head"><h2 id="health-activity"><ScrollText size={18} aria-hidden="true" />What the team did</h2></div>
        {activity === null ? <p className="muted small">The log could not be read. Try again in a moment.</p> : activity.length === 0 ? (
          <EmptyState icon={ScrollText} title="Nothing yet" description="Approvals, role changes, published notices and Drive changes are listed here." />
        ) : (
          <ul className="list">
            {activity.map(event => (
              <li key={event.id} className="list-item">
                <div className="list-item-body"><div className="list-item-title">{event.actor?.name ?? event.actor?.email ?? (event.action.startsWith('HACKATHON_REQUEST') ? 'The site' : 'Someone whose account is gone')} {describeAction(event)}</div><div className="list-item-meta">{timeAgo(event.createdAt)}</div></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
