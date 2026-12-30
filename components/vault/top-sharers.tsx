import Link from 'next/link';
import { achievements, boards } from '@/lib/server/contributors';

export async function TopSharers({ userId }: { userId: string }) {
  const data = await Promise.all([boards(), achievements(userId)]).catch(() => null);
  if (!data) return null;
  const [{ monthly, lifetime }, mine] = data;
  function list(rows: typeof monthly) {
    if (!rows.length) return <p className="small muted">No approved contributions yet.</p>;
    return (
      <ol className="stack stack-sm" style={{ padding: 0, listStyle: 'none' }}>
        {rows.map(row => (
          <li key={row.id} style={{ display: 'grid', gridTemplateColumns: '3ch minmax(0,1fr) auto', alignItems: 'center', gap: 10 }}>
            <span className="small muted">#{row.rank}</span>
            <Link className="truncate" href={'/community/u/' + row.id}>{row.name}{row.id === userId ? ' (you)' : ''}</Link>
            <span className="badge badge-accent">{row.count} {row.count === 1 ? 'file' : 'files'}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <section className="card stack" aria-labelledby="sharers-title">
      <h2 className="h4" id="sharers-title">Vault leaderboard</h2>
      <p className="small muted">Top 10 by approved files submitted this month (IST). Equal totals share a rank.</p>
      {list(monthly)}
      <p className="small">Your contributions · {mine.recent} this month · {mine.total} all time</p>
      <details><summary className="strong">All-time leaders</summary>{list(lifetime)}</details>
      <details><summary>How to earn badges</summary>
        <p className="small">Earn Contributor at 1 approved file, Regular contributor at 5, Study guide at 10 and Vault mentor at 25. The top three ranks also earn a profile badge for the current month.</p>
      </details>
    </section>
  );
}
