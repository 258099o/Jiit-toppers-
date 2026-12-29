import { Activity, Gauge, ScrollText } from 'lucide-react';
import { EmptyState, Stat, timeAgo } from '@/components/ui/display';
import { describeAction } from '@/lib/admin/activity.mjs';
import { getLatencyStats, getRuntimeStats, SLOW_QUERY_MS } from '@/lib/observability/telemetry.mjs';
import { prisma } from '@/lib/prisma';
import { serviceChecks } from '@/lib/server/status';

const STATE = { up: ['Working', 'badge badge-success'], down: ['Not working', 'badge badge-warm'], off: ['Not set up', 'badge'] } as const;
const ms = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`);

/** For admins: what the site depends on, how fast this server answers, and what the team has done. */
export async function SiteHealth() {
  const [{ checks }, activity] = await Promise.all([
    serviceChecks(),
    prisma.auditEvent.findMany({
      where: { entityType: { not: 'assistant' } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, action: true, entityType: true, metadata: true, createdAt: true, actor: { select: { name: true, email: true } } },
    }).catch(() => null),
  ]);
  const speed = getLatencyStats();
  const { since, failures, cache, database } = getRuntimeStats();
  const slowest = Object.entries(speed.routes).sort(([, a], [, b]) => b.p95Ms - a.p95Ms).slice(0, 8);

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
        <p className="small muted">Measured by the server that made this page, which started {timeAgo(new Date(since))}. Vercel runs several and restarts them often, so use this to spot a problem, not as a total.</p>
        <div className="health-stats">
          <Stat label="Usual answer" value={speed.totalCount ? ms(speed.p50Ms) : '—'} hint={`${speed.totalCount} answers timed`} />
          <Stat label="Slow answer" value={speed.totalCount ? ms(speed.p95Ms) : '—'} hint="1 in 20 is slower" />
          <Stat label="Slowest" value={speed.totalCount ? ms(speed.p99Ms) : '—'} hint="1 in 100 is slower" />
          <Stat label="Failures" value={failures} hint="Errors and lost database" />
          <Stat label="Database" value={database.count ? ms(database.p95Ms) : '—'} hint={`1 in 20 is slower; ${database.slow} over ${ms(SLOW_QUERY_MS)}`} />
          <Stat label="Cache" value={cache.hitPercent === null ? '—' : `${cache.hitPercent}%`} hint={`of ${cache.reads} reads were ready`} />
        </div>
        {slowest.length > 0 && (
          <div className="table-wrap health-table">
            <table className="table">
              <caption className="sr-only">Slowest addresses on this server</caption>
              <thead><tr><th scope="col">Address</th><th scope="col" className="num">Times</th><th scope="col" className="num">Usual</th><th scope="col" className="num">Slow</th></tr></thead>
              <tbody>{slowest.map(([route, stats]) => <tr key={route}><td><code>{route}</code></td><td className="num">{stats.count}</td><td className="num">{ms(stats.p50Ms)}</td><td className="num">{ms(stats.p95Ms)}</td></tr>)}</tbody>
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
