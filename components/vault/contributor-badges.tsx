import { achievements } from '@/lib/server/contributors';

export async function ContributorBadges({ id }: { id: string }) {
  const stats = await achievements(id).catch(() => null);
  if (!stats?.badge) return null;
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      <span className="badge badge-accent" title={stats.total + ' approved files'}>{stats.badge}</span>
      {stats.rank && <span className="badge badge-success">Vault #{stats.rank} this month</span>}
    </div>
  );
}
