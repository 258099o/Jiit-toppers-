# Operations and recovery

## PostgreSQL backups

The scheduled GitHub Actions workflow is intentionally fail-visible: it must not report a successful backup when no database credential is configured.

Configure these repository Actions secrets:

- `DATABASE_DIRECT_URL` — preferred Neon direct (non-pooled) PostgreSQL connection string with backup/read privileges. The workflow falls back to `DATABASE_URL` only if this is absent.
- `DATABASE_URL` — optional fallback. Prefer the direct connection URL because transaction poolers are not suitable for every `pg_dump` workflow.

The workflow runs a compressed custom-format `pg_dump`, checks the archive with `pg_restore --list`, restores it into a disposable PostgreSQL 16 database, and uploads the dump plus SHA-256 checksum as a private Actions artifact with 14-day retention.

A successful restore check verifies that the archive can be replayed into a clean PostgreSQL instance. It does not replace Neon point-in-time recovery, off-site retention, or a periodic application-level recovery drill. Keep Neon PITR enabled and choose a retention period appropriate to the data and account plan.

### Manual restore

1. Download the required backup artifact from the successful `Production Ops (Backup & Health Rollback Check)` workflow run.
2. Verify the checksum from the same artifact: `sha256sum -c jiit-toppers-<timestamp>.dump.sha256` (adjust the filename if the artifact download tool changes the directory prefix).
3. Restore into a new, empty PostgreSQL database first: `pg_restore --exit-on-error --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" jiit-toppers-<timestamp>.dump`.
4. Verify application-critical tables and row counts before changing any production connection string.
5. Never restore over production as the first recovery test.

## Vercel deployment health

The production deployment health workflow checks `/api/health` after a successful production deployment. Configure `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` to permit the rollback step. Without those credentials the workflow reports that automatic rollback could not be performed; it does not claim rollback succeeded.

Preview deployments are not promoted automatically by this workflow. Database migrations and production promotion remain deliberate release actions.

## Distributed rate limiting

Set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to enable shared fixed-window counters across serverless instances. When Redis is configured but unavailable, API requests using `allowAsync` fail closed. If Redis is not configured, the application uses a per-instance in-memory fallback; that fallback is not globally consistent and must not be treated as production-grade distributed protection.
