# Operations and recovery

## PostgreSQL backups

The scheduled GitHub Actions workflow is intentionally fail-visible: it must not report a successful backup when no database credential is configured.

Configure these repository Actions secrets:

- `DATABASE_DIRECT_URL` — preferred Neon direct (non-pooled) PostgreSQL connection string with backup/read privileges. The workflow falls back to `DATABASE_URL` only if this is absent.
- `DATABASE_URL` — optional fallback. Prefer the direct connection URL because transaction poolers are not suitable for every `pg_dump` workflow.

The workflow runs a compressed custom-format `pg_dump`, checks the archive with `pg_restore --list`, restores it into a disposable PostgreSQL 17 database, and uploads the dump plus SHA-256 checksum as a private Actions artifact with 14-day retention.

A successful restore check verifies that the archive can be replayed into a clean PostgreSQL instance. It does not replace Neon point-in-time recovery, off-site retention, or a periodic application-level recovery drill. Keep Neon PITR enabled and choose a retention period appropriate to the data and account plan. On 2026-12-28 the project kept 6 hours of history, and Neon refused a snapshot schedule for it, so this workflow is the only daily backup.

### Manual restore

1. Download the required backup artifact from the successful `Production Ops (Backup & Health Rollback Check)` workflow run.
2. Verify the checksum from the same artifact: `sha256sum -c jiit-toppers-<timestamp>.dump.sha256` (adjust the filename if the artifact download tool changes the directory prefix).
3. On a new server, create the roles the row rules name: `CREATE ROLE jt_student NOLOGIN NOINHERIT; CREATE ROLE jt_site NOLOGIN;`. After step 4, run the `migration.sql` of `20261229000300_student_rows` and then `20261229000500_site_role` again; both are safe to repeat and put back the permissions a dump leaves out.
4. Restore into a new, empty PostgreSQL database first: `pg_restore --exit-on-error --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" jiit-toppers-<timestamp>.dump`.
5. Verify application-critical tables and row counts before changing any production connection string.
6. Never restore over production as the first recovery test.

## Vercel deployment health

The production deployment health workflow checks `/api/health` after a successful production deployment. Configure `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` to permit the rollback step. Without those credentials the workflow reports that automatic rollback could not be performed; it does not claim rollback succeeded.

Preview deployments are not promoted automatically by this workflow. Database migrations and production promotion remain deliberate release actions.

## Distributed rate limiting

Set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to enable shared fixed-window counters across serverless instances. When Redis is configured but unavailable, rate-limited API requests are refused. If Redis is not configured, the application uses a per-instance in-memory fallback; that fallback is not globally consistent and must not be treated as production-grade distributed protection.

A whole hostel can share one address, so:

- **Signed-in routes** use `guard` with `rateLimit: { scope, max, windowMs }`. `max` applies to each account. The address gets 20 times that (at most 1,200 a minute), checked before sign-in is looked up.
- **Open routes** use `limitAddress` with a generous number. Add `limitCaller` to give each signed-in student a limit of their own.
- **Anything that checks a code, password or key** stays strict per address (`strictAddress: true`, or a low `limitAddress`) and is also counted per account or email, so changing networks buys no more guesses. The limits for sign-in codes are in `lib/auth/relay-limits.mjs`.

A refused request gets status 429, a `Retry-After` header, and `{ "error": "RATE_LIMITED", "message": "…" }`. Show `message`: `messageFor` and `rateLimitText` do this.

## Releasing

Merging to `main` does not change the live site. The Vercel project is not connected to the GitHub repository, so each release is deployed by hand:

1. CI is green on `main`, browser journeys included.
2. If `prisma/migrations` has a folder that production lacks, take a Neon snapshot and run `npx prisma migrate deploy` with the direct production connection string. The free plan keeps one manual snapshot.
3. From a clean checkout of `main` linked to the `jiit-toppers` Vercel project, run `vercel deploy --prod`.
4. Open `/api/health` (expect `"status":"ok"`), then a page the release changed.
5. If something is wrong, `vercel rollback` returns to the previous deployment.

Connecting the repository under the Vercel project's Git settings makes step 3 automatic. Migrations stay a separate step.

`20261229000300_student_rows` creates the role `jt_student` and `20261229000400_subject_notices` adds one column. Apply both before deploying the code that came with them: without the first, every signed-in page fails, and `/api/health` says `migration_required`. The deployment before them keeps working with both applied.

`20261229000500_site_role`, `20261229000600_own_links` and `20261229000700_record_indexes` add a role, checks and indexes. The running site works with or without them.

The site connects as `neondb_owner`, which has `BYPASSRLS`. Private records are read as `jt_student` instead; see `docs/security-posture.md`. Do not add `FORCE ROW LEVEL SECURITY`: the owner role is what runs moderation, sharing and admin work.

Before a production schema release: take and restore-verify a backup, review the pending migration SQL, run `prisma migrate deploy` during an approved maintenance/release window, verify the migration ledger and table flags, then promote the matching application build.

## Authentication posture

The live Neon Auth configuration inspected on 2026-12-25 has email/password sign-up enabled, but email verification is not required. The configured Managed Better Auth plugin list does not include a user-facing two-factor-authentication plugin. Neon account/organization 2FA protects access to the Neon control plane; it is not equivalent to requiring 2FA from JIIT Toppers students.

Do not claim end-user 2FA is enabled. Enabling mandatory email verification or migrating to an auth setup with end-user 2FA requires a deliberate rollout and recovery plan so existing students are not locked out. Neon Auth trusted origins currently include the production domain; preview authentication should be tested separately before adding preview domains.
