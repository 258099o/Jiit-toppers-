# JIIT Toppers — Autonomous progress

_Last updated: 2026-12-29, branch `feat/vault-reader`, merged with `main` at `0e90637`_

## State now

- **Live:** `main` with PRs up to 115, deployed 2026-12-29 at 10:34 IST, with `20261229000200_class_batch` applied.
- **Branch `feat/vault-reader`:** file reader, past papers by exam, damaged addresses answer 404, a dashboard that no longer waits or jumps, private records locked per student in the database, notices about one subject, breadcrumbs, the admin Site health screen, and `docs/google-sign-in.md`.
- **Two migrations to apply before deploying it:** `20261229000300_student_rows`, then `20261229000400_subject_notices`. Both only add things, and the version now live keeps working with them. See "Releasing" in `docs/operations.md`.

## Needs the owner

- Add `DATABASE_DIRECT_URL` to the repository's Actions secrets. No nightly backup has succeeded without it.
- Connect both Drive accounts at `/admin/drive`.
- Publish the Connect add-on (`docs/connect-add-on.md`) and try it with a real JIIT account.
- Put our Google client in Neon Auth: `docs/google-sign-in.md`.
- Publish the first announcements, exams, events and clubs at `/admin`. Production has none.
- Change the passwords that were shared in chat.

## Not done

- A database login for the site that is not the owner (`docs/security-posture.md`).
- Shared Redis: the site runs on per-instance memory, with Postgres for repeat-safe submissions.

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

