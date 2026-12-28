# JIIT Toppers — Autonomous progress

_Last updated: 2026-12-28 • Branch `feat/vault-makeover` (contains all of PR 107 and `main` at `9353252`)_

## State now

- **Merged:** PR 106. Its two migrations are applied in production.
- **Open:** PR 107 (Google sign-in, sign-out, 2FA and save fixes) and the vault makeover, which includes all of PR 107. Neither is deployed.
- **Vault makeover:** branch, then semester, then subject; one file type at a time; extra filters hidden; pinned subjects, finished files, popular this week; curated files open to visitors, student uploads and private Drive files behind sign-in.
- **Speed:** home page 55 fps laptop, 54 fps phone, measured locally with the processor slowed 4 times.
- **Tested:** 406 unit tests passed, 1 skipped; 26 of 26 browser journeys; lint, types and build clean; no known high-severity production dependency vulnerabilities.

## Waiting to be done

1. Merge the vault makeover PR, then verify production.
2. Take a snapshot and apply `20261228000300_vault_subject_opens` (adds one table; the site works without it, "Popular this week" stays empty).
3. Light theme: inactive tabs and the header are grey on grey.
4. More royal look across the site (owner's latest request).
5. Layout shift on home and mess, the 3D scene's startup block, knip/jscpd/madge, both final reports.

## Needs the owner

- Google client ID and secret in Neon, with `GOOGLE_SIGNIN_DIRECT=true` in Vercel at the same time, after the code is deployed. A real Google login through the new flow has not been tried.
- Connect both Drive accounts at `/admin/drive`.
- Change the passwords that were shared in chat.

## Earlier run (PR 106)

### Completed

- **Submissions are safe to retry without Redis.** Community posts, hackathon and
  career submissions used an `Idempotency-Key` that required shared Redis.
  Production has no Redis (`/api/health` → `cache: memory`), so every such POST
  returned **503**. Now backed by a small Postgres table (`IdempotencyRecord`,
  additive migration, RLS on) with the run-once logic factored into
  `lib/http/idempotency-core.mjs` and unit-tested. Redis is still used when set.
- **First-sign-in race fixed.** Concurrent first requests from one new student
  hit the `authProviderId` unique constraint and the losers failed with
  "already linked to another sign-in method". `upsertAppUser` now find → create
  `skipDuplicates` → read back, and only writes the email when it changed.
- **Approved contributions appear at once.** The merged vault index is cleared
  when a resource is approved, retitled or removed.
- **Google Drive Study Vault** (built earlier in the run, base `81aebf0`):
  schema + additive migration (`DriveAccount`, `DriveFolder`, `DriveFile`,
  `VaultVote`, RLS on), encrypted token storage, sync with lease, admin
  classification + correction, library explorer, votes, search integration.
- **End-to-end test suite (Playwright + Edge).** New `e2e/` suite with a server
  stub that stands in for the sign-in service and Google Drive and blocks every
  other outside host, driven against an isolated Neon test branch.

### Tested then

- `npx tsc --noEmit` — clean.
- `npx eslint .` — clean.
- `npx next build` — succeeds.
- `npm test` (node:test) — **390 passed, 1 skipped, 0 failed** (391 total).
- **E2E — 18 passed, 0 failed** on desktop + phone:
  - admin: connect Drive, add a folder, correct an unrecognised file, correction
    survives a re-sync, deleted file leaves the library then is restored, forged
    callback refused, token stored encrypted, unselected folder never read.
  - student: sign in → onboard → study from the vault → sign out; access rules
    (401 signed out, 404 hidden files, 403 admin/cross-site); several first
    requests make exactly one account; a shared Drive link is reviewed by a
    moderator then listed with credit; community ask → answer; a career
    submission saves once even when sent twice; attendance planner advice.
  - a sweep of 31 routes on desktop and phone: no sideways scroll, no uncaught
    or console errors.

