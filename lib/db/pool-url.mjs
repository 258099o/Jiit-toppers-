/**
 * Appends safe serverless connection-pooling defaults to PostgreSQL connection strings
 * when pointing at managed poolers (Neon / Supabase PgBouncer) without altering local/direct URLs.
 */
export function pooledDatabaseUrl(rawUrl, options = {}) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return undefined;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }

  const isPostgres = parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:';
  if (!isPostgres) return trimmed;

  const host = parsed.hostname.toLowerCase();
  const isManagedPooler =
    host.includes('-pooler.') ||
    host.includes('.pooler.') ||
    parsed.port === '6543';

  if (isManagedPooler) {
    if (!parsed.searchParams.has('pgbouncer')) {
      parsed.searchParams.set('pgbouncer', 'true');
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', String(options.connectionLimit ?? 10));
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', String(options.poolTimeout ?? 15));
    }
  }

  return parsed.toString();
}
