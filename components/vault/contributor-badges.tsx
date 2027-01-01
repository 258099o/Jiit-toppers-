import { achievements, type ContributorTier } from '@/lib/server/contributors';

/** Keep earned vault badges distinct from assigned community permission roles. */
export function ContributorTierBadge({ tier, inline = false }: { tier: ContributorTier | undefined; inline?: boolean }) {
  if (!tier) return null;
  const label = inline && tier.badge === 'Contributor' ? 'Vault contributor' : tier.badge;
  return <span className="badge badge-accent" title={`${tier.total} approved ${tier.total === 1 ? 'file' : 'files'}`} aria-label={`${label}, ${tier.total} approved study files`}>{label}</span>;
}

export async function ContributorBadges({ id }: { id: string }) {
  const stats = await achievements(id).catch(() => null);
  if (!stats?.badge) return null;
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      <ContributorTierBadge tier={{ total: stats.total, badge: stats.badge }} />
      {stats.rank && <span className="badge badge-success">Vault #{stats.rank} this month</span>}
    </div>
  );
}
