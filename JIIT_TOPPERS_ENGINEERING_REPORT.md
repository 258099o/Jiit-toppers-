# JIIT Toppers — Engineering Report

_2026-12-28 • Branch `feat/launch-finish` • Base HEAD `81aebf0`_

This is the summary report. The detailed version, with the authorization
boundaries and full test output, is in
[`JIIT_TOPPERS_FINAL_ENGINEERING_REPORT.md`](./JIIT_TOPPERS_FINAL_ENGINEERING_REPORT.md).
Live progress is tracked in
[`AUTONOMOUS_PROGRESS.md`](./AUTONOMOUS_PROGRESS.md).

## What changed

- **Fixed a production-wide 503**: community posts and hackathon/career
  submissions failed because the idempotency guard needed Redis and production
  has none (`/api/health` → `cache: memory`). Now backed by a Postgres table, so
  they work without Redis. Redis still used when configured.
- **Fixed the first-sign-in race** that returned "already linked to another
  sign-in method" for new students under concurrent first requests.
- **Google Drive Academic Vault** (built on `81aebf0`): schema + additive
  migration, encrypted token storage, sync, admin classification with
  correction, library explorer, search, votes, student-share → approval flow.
  Connecting the two Drive accounts is a one-time OAuth consent at `/admin/drive`.
- **End-to-end suite** (Playwright + Edge, isolated Neon test branch): 18
  journeys covering admin Drive, the student path, access rules, posting
  reliability and a 31-route layout sweep.

## Verification (all ran this session)

- `tsc` clean · `eslint` clean · `next build` succeeds.
- `npm test` — **390 passed, 1 skipped, 0 failed**.
- E2E — **18 passed, 0 failed** (desktop + phone).

## Authentication, compared with JIIT Pulse

Account sign-in, sign-out, sessions and protected routes work **with no
bookmark**; sign-out also clears this device's cached data. Networks that block
`*.neon.tech` fall back to the email code, which works everywhere. A true
one-tap Google button needs an owner-configured Google OAuth client + Neon
provider. My JIIT's live data still uses the one-tap bookmark because the portal
now binds its Google login to its own OAuth client and dropped the old password
protocol — a no-bookmark pull would need JIIT to allowlist our domain.

## Awaiting the owner

Push, PR and the production migration are **done**: commit `8f875f0` is pushed,
PR [#106](https://github.com/Jiit-toppers/web/pull/106) is open against `main`,
and both additive migrations are applied and verified on the prod Neon branch
(snapshot `snap-dark-bird-biwbs0tn` taken first). Remaining for the owner: merge
PR #106 so Vercel deploys the code (I do not merge PRs); and the Google Cloud +
Neon OAuth setup for one-tap sign-in and the Drive vault consent.
