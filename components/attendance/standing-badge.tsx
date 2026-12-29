import type { Standing } from '@/lib/attendance/words.mjs';

const BADGE = { below: 'badge-danger', limit: 'badge-warm', safe: 'badge-success' } as const;

/** Says where a subject stands in words, so the colour is never the only sign. */
export function StandingBadge({ standing }: { standing: Standing }) {
  return <span className={`badge ${BADGE[standing.status]}`}>{standing.label}</span>;
}
