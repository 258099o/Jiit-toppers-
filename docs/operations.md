# Operations and recovery

## PostgreSQL backups

The scheduled GitHub Actions workflow is intentionally fail-visible: it must not report a successful backup when no database credential is configured.

Configure these repository Actions secrets:

- `DATABASE_DIRECT_URL` — preferred Neon direct (non-pooled) PostgreSQL connection string with backup/read privileges. The workflow falls back to `DATABASE_URL` only if this is absent.
- `DATABASE_URL` — optional fallback. Prefer the direct connection URL because transaction poolers are not suitable for every `pg_dump` workflow.
- `BACKUP_PASSPHRASE` — at least 20 characters. Required while this repository is public: anyone signed in to GitHub can download the artifacts of a public repository. Without it the workflow stops before it reads the database. Keep a copy somewhere other than GitHub, which never shows a secret again; without it the backups cannot be opened. A private repository may leave it out, and the backup is then uploaded unencrypted.

Every day at 02:23 UTC the workflow runs a compressed custom-format `pg_dump`, checks the archive with `pg_restore --list`, restores it into a disposable PostgreSQL 17 database, encrypts it (GnuPG, AES-256), checks that it opens again, and uploads the encrypted file plus its SHA-256 checksum with 14-day retention. A failed run names each missing secret.

A successful restore check verifies that the archive can be replayed into a clean PostgreSQL instance. It does not replace Neon point-in-time recovery, off-site retention, or a periodic application-level recovery drill. Keep Neon PITR enabled and choose a retention period appropriate to the data and account plan. On 2026-12-28 the project kept 6 hours of history, and Neon refused a snapshot schedule for it, so this workflow is the only daily backup.

### Manual restore

1. Download the required backup artifact from the successful `Production Backup & Restore Check` workflow run.
2. Verify the checksum from the same artifact: `sha256sum -c jiit-toppers-<timestamp>.dump.gpg.sha256` (adjust the filename if the artifact download tool changes the directory prefix). Then open it with the passphrase: `gpg --decrypt --output jiit-toppers-<timestamp>.dump jiit-toppers-<timestamp>.dump.gpg`. An unencrypted backup has no `.gpg` in its names and skips this.
3. On a new server, create the roles the row rules name: `CREATE ROLE jt_student NOLOGIN NOINHERIT; CREATE ROLE jt_site NOLOGIN;`. After step 4, run the `migration.sql` of `20261229000300_student_rows` and then `20261229000500_site_role` again; both are safe to repeat and put back the permissions a dump leaves out.
4. Restore into a new, empty PostgreSQL database first: `pg_restore --exit-on-error --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" jiit-toppers-<timestamp>.dump`.
5. Verify application-critical tables and row counts before changing any production connection string.
6. Never restore over production as the first recovery test.

## Checking a deployment, and rolling back

`Post-Deploy Health & Auto-Rollback` is the only workflow that rolls back. It runs `.github/workflows/verify-production.mjs` after a production deployment that GitHub is told about, or by hand from the Actions tab. While the Vercel project is not connected to this repository (see Releasing), GitHub is not told, so run it by hand after each release.

It asks the production address (`PRODUCTION_URL`, or `https://jiit-toppers.vercel.app`) for `/api/health` up to six times, 15 seconds apart. It does not ask a deployment's own address, because that redirects to the main one.

| What it sees | What it does |
|---|---|
| Two good answers in a row | Passes |
| Every answer shows a fault of the deployment itself: a crash in the site's code, settings missing, or code newer than the database | Rolls back, if allowed |
| Anything else: no network, a redirect, a login page, 429, a database or Redis outage, mixed answers | Fails and changes nothing |

Before rolling back it confirms with Vercel that the deployment is the one serving production, finds the one before it, and checks the site once more. Afterwards it checks that the previous deployment is serving and answers well. The run stays red either way, because the release did not stay live. After a rollback Vercel stops putting new deployments live by itself until one is promoted (`vercel promote`).

Rolling back needs the Actions secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`. When one is missing, a run that needs to roll back, or was asked to be able to, fails and names it; a healthy run passes with a warning. A run started by hand rolls back only with `allow_rollback` ticked, and only production.

Preview deployments are not promoted automatically by this workflow. Database migrations and production promotion remain deliberate release actions.

## Health and figures

`GET /api/health` is public. It answers `{ "status", "services" }` and nothing else: 200 when everything works, 503 otherwise. One check serves everyone who asks the same server within five seconds, and a database that takes over four seconds counts as unavailable. `/status` does its own checks (`lib/server/status.ts`) and does not read this address.

`GET /api/health?details=1` adds speed, error rate, cache hits, circuit breakers and background jobs. It is for a signed-in administrator only. Signing in needs the database, so during a database outage use the Vercel logs instead. When Redis is set up but down, this address answers 429 and new sign-ins are refused, because rate limits fail closed; an administrator who is already signed in can still open Site health.

The Site health tab on `/admin` shows the same figures, and says which of these they are:

- **All servers, last 24 hours**, when Redis is set up (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). Each server adds its counts to one Redis hash per hour, at most once every 30 seconds and only after an answer has been sent. Each hour is limited to about 1,500 fields and expires after 26 hours. Times are kept in ranges, so percentiles are estimates. A server that stops can lose its last half minute, and counts that could not be sent are dropped, so totals can be a little low.
- **One server only**, when Redis is not set up or cannot be read. Each server keeps its own numbers and loses them when it stops, so they are not a total for the site.

Only API answers are timed. An answer with a 5xx status counts as an error.

### Background jobs

`POST /api/jobs/process` runs up to 20 waiting jobs. It needs the `x-cron-secret` header to match `CRON_SECRET`, or an administrator. Nothing calls it on a schedule. It logs `jobs.need_attention` when a job fails or the failed list is not empty; Site health shows how many wait and how many failed for good.

## Content Security Policy

The policy is enforced, and lives in `lib/http/csp.mjs`.

- Pages made on each request get a new nonce from `proxy.ts`, so an injected inline script does not run.
- Pages built ahead of time (`/changelog`, `/contact`, `/offline`, `/privacy`, `/account/academics` and the not-found page) cannot carry a nonce and still allow inline scripts. They show nothing a visitor wrote. Giving them a nonce would mean building them on every visit.
- A page added later is in neither list: `tests/csp.test.mjs` fails until you decide.

Exceptions, and why:

| Allowed | For |
|---|---|
| Inline styles | React writes style attributes, which a nonce cannot cover |
| `wasm-unsafe-eval` | The on-device AI compiles WebAssembly. It does not allow `eval` |
| `blob:` in `object-src` and `frame-src` | The marks sheet from the JIIT portal is a PDF made in the page. Chrome shows it in a frame of its own |
| `blob:` in `worker-src` | Workers started by libraries |
| Google, Hugging Face, GitHub raw files, Neon | Sign-in, Drive, the AI model and its runtime. Each address is listed in the file |

A Study Vault file has a policy of its own that lets it show itself and load nothing.

Browsers report what was blocked to `/api/telemetry/csp`, which logs `csp.blocked` with the directive and the origin only. To find a feature the policy breaks, look for that event after a release. If the sign-in service moves off `*.neon.tech`, add its address to `connect-src`.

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
4. Run `Post-Deploy Health & Auto-Rollback` from the Actions tab, or open `/api/health` (expect `"status":"ok"`). Then open a page the release changed.
5. If something is wrong, `vercel rollback` returns to the previous deployment.

Connecting the repository under the Vercel project's Git settings makes step 3 automatic. Migrations stay a separate step.

`20261229000300_student_rows` creates the role `jt_student` and `20261229000400_subject_notices` adds one column. Apply both before deploying the code that came with them: without the first, every signed-in page fails, and `/api/health` says `migration_required`. The deployment before them keeps working with both applied.

`20261229000500_site_role`, `20261229000600_own_links` and `20261229000700_record_indexes` add a role, checks and indexes. The running site works with or without them.

The site connects as `neondb_owner`, which has `BYPASSRLS`. Private records are read as `jt_student` instead; see `docs/security-posture.md`. Do not add `FORCE ROW LEVEL SECURITY`: the owner role is what runs moderation, sharing and admin work.

Before a production schema release: take and restore-verify a backup, review the pending migration SQL, run `prisma migrate deploy` during an approved maintenance/release window, verify the migration ledger and table flags, then promote the matching application build.

## Authentication posture

The live Neon Auth configuration inspected on 2026-12-25 has email/password sign-up enabled, but email verification is not required. The configured Managed Better Auth plugin list does not include a user-facing two-factor-authentication plugin. Neon account/organization 2FA protects access to the Neon control plane; it is not equivalent to requiring 2FA from JIIT Toppers students.

Passwords belong to Neon Auth. This site refuses password sign-in and sign-up and stores no password, and must not add a second store. Neon's documentation says Managed Better Auth is built on Better Auth and does not name the hash. Better Auth's documentation says passwords are hashed with `scrypt` by default (https://better-auth.com/docs/reference/security, read 2026-12-29). Whether Neon changes that default is not documented.

Do not claim end-user 2FA is enabled. Enabling mandatory email verification or migrating to an auth setup with end-user 2FA requires a deliberate rollout and recovery plan so existing students are not locked out. Neon Auth trusted origins currently include the production domain; preview authentication should be tested separately before adding preview domains.
