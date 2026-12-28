# JIIT Toppers — Autonomous progress

_Last updated: 2026-12-28 • Branch `feat/launch-finish` • Base HEAD `81aebf0`_

This file tracks the autonomous engineering run. It is updated after each milestone.

## Completed this run (code ready, not yet pushed/deployed)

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

## Tested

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

## Needs the owner (authorization boundaries)

1. **Deploy to production (merge).** DONE so far: commit `8f875f0` pushed to
   `origin/feat/launch-finish`; PR [#106](https://github.com/Jiit-toppers/web/pull/106)
   open against `main`; both additive migrations (`drive_vault`,
   `idempotency_records`) applied to the production Neon branch
   `br-patient-dew-bi0ehexy` and verified (5 new tables, RLS on) — snapshot
   `snap-dark-bird-biwbs0tn` taken beforehand. REMAINING (owner): review and
   merge PR #106 so Vercel deploys the code; I do not merge PRs or push to `main`.
   Schema is already ahead of code (expand phase), so the deploy is safe.
2. **One-click Google account sign-in.** Today the site signs in with the Neon
   redirect flow (blocked on some Jio DNS, so students are steered to the email
   code, which works on every network). A true one-tap Google button needs our
   own Google OAuth client (authorised origin `jiit-toppers.vercel.app`) added to
   Neon Auth as the Google provider. Both steps are in the owner's Google Cloud
   and Neon dashboards. The button code already supports it when the client id is
   set.
3. **Academic Vault content.** Connecting `jiittoppers@gmail.com` /
   `jiitextra@gmail.com` and choosing folders is a one-time OAuth consent at
   `/admin/drive`, plus enabling the Drive API and scopes in Google Cloud.
4. **My JIIT live data without the bookmark.** JIIT's own portal now uses plain
   (unsealed) request bodies and a Google-token login bound to JIIT's own OAuth
   client; the previous password/captcha login protocol is dead (confirmed from
   the portal's current build). A no-bookmark pull would need JIIT to allowlist
   our domain on their Google client, which is not ours to set. The one-tap
   bookmark remains the safe cross-origin path; account sign-in itself needs no
   bookmark.

## Known limitations

- Fees, attendance and the marks PDF against a live JIIT session are unverified
  from this network/run (no test account; credentials are never entered/stored).
- E2E is not yet wired into CI (it needs a browser install step and
  `E2E_DATABASE_URL` = the CI Postgres).

## Next

Push, PR and the production migration are done (see "Needs the owner" #1); the
only remaining gate there is the owner merging PR #106 so Vercel deploys. Live
verification follows that deploy. Continuing meanwhile on independent work: the
UI/mobile/performance passes, security hardening, wiring E2E into CI, and the
profile/dashboard gaps.
