import 'server-only';

/**
 * Database-backed write throttling. Counts the caller's own recent rows, so it
 * works across serverless instances without extra infrastructure.
 */
export async function withinLimit(countRecent: (since: Date) => Promise<number>, max: number, windowMinutes: number) {
  const since = new Date(Date.now() - windowMinutes * 60_000);
  return (await countRecent(since)) < max;
}
