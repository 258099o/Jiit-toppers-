# JIIT Toppers — Final Engineering Report

_Last updated 2026-12-29 • production runs `main` at `0a4e4cb`_

Status keys: **[Completed]** code written · **[Tested]** ran and passed here ·
**[Deployed]** live in production · **[Awaiting]** needs an owner authorization ·
**[Not implemented]**.

## 1. Headline

The run focused on **P0 — make everything that exists work** and on the
**Academic Vault (P2)**. The largest production defect found and fixed: every
idempotent POST (community posts, hackathon and career submissions) returned
**503** in production because the idempotency guard required Redis and
production runs on the in-memory cache (confirmed live: `/api/health` →
`"cache":"memory"`, and `POST /api/hackathons` → 503). It is now backed by
Postgres, so these features work without Redis.

Everything up to PR [#112](https://github.com/Jiit-toppers/web/pull/112) is merged
and live. What is left needs the owner's own accounts (section 8).

### Added on 2026-12-28 and 2026-12-29

| Work | PR | Status |
|------|----|--------|
| My JIIT without the bookmark (Connect add-on), sign-out forgets the portal session | [#110](https://github.com/Jiit-toppers/web/pull/110) | [Completed] [Tested] [Deployed]; a real JIIT sign-in is [Awaiting] |
| Campus, branch and semester set up once; own subjects and files on the dashboard | [#112](https://github.com/Jiit-toppers/web/pull/112) | [Completed] [Tested] [Deployed] |
| Exams, syllabus and student questions on subject pages | #112 | [Completed] [Tested] [Deployed] |
| Contributor role and a People screen for admins | #112 | [Completed] [Tested] [Deployed] |
| Phone layout and contrast fixes, health check covers the new tables | #112 | [Completed] [Tested] [Deployed] |
| Text typed before a slow page finishes loading is kept (sign-in, searches, new thread) | branch `feat/royal-vault` | [Completed] [Tested]; not deployed |
| After sign-in: name and Google photo, one-tap setup first, own subjects at the top | same branch | [Completed] [Tested]; not deployed |
| Study Vault: subjects as leather books, compact picker and file rows, a place in the phone's bottom bar | same branch | [Completed] [Tested]; not deployed |
| Class batch on the profile, and a timetable classmates in the same campus, semester and batch can share and reuse (`BatchTimetable`, migration `20261229000200_class_batch`) | same branch | [Completed] [Tested]; not deployed |
| Attendance shield in gold and navy; its refresh button now fetches from JIIT instead of replaying an animation | same branch | [Completed] [Tested], except the refresh, which needs a real JIIT session |

## 2. Bugs fixed  [Completed] [Tested]

| # | Defect | Where | Fix |
|---|--------|-------|-----|
| 1 | Idempotent POSTs 503 in production (no Redis) | `lib/http/idempotency.ts` | Postgres-backed store `IdempotencyRecord`; run-once core extracted and unit-tested; Redis still used when configured |
| 2 | First sign-in race → "already linked to another sign-in method" | `lib/auth/current-user.ts` | find → createMany `skipDuplicates` → read back; email written only on change |
| 3 | Approved contribution not visible until cache expiry | `app/api/resources/[id]/route.ts` | clear the merged vault index on approve / retitle / remove |
| 4 | Student upload ids vs catalogue ids mismatched in "saved" | `components/vault/use-vault.ts` | unify `s_`/`p_`/`catalogue:` id forms |

## 3. Google Drive Academic Vault  [Completed] [Tested] · content [Awaiting]

Built on base `81aebf0`:

- **Schema** (additive migration `20261228000100_drive_vault`, RLS on):
  `DriveAccount`, `DriveFolder`, `DriveFile`, `VaultVote`.
- **Server**: OAuth connect + encrypted (AES-GCM) refresh-token storage, folder
  discovery and browse, sync with a 90s lease and a 6h staleness refresh, a
  merged index cached 60s, admin classification with manual correction.
- **Hierarchy**: Campus → Branch → Semester → Subject → Resource type, with
  automatic classification (`lib/vault/classify.mjs`) the admin can override.
- **UI**: library explorer, file list/cards, search, filters, votes, "recently
  opened", student share form → moderator approval → listed with credit.
- **Boundary**: connecting `jiittoppers@gmail.com` / `jiitextra@gmail.com` and
  choosing folders is a one-time OAuth consent at `/admin/drive`, plus enabling
  the Drive API and scopes in Google Cloud. No credentials are hardcoded; the
  integration is complete up to that consent. **[Awaiting]**

## 4. Authentication  [Completed] (account) · one-tap [Awaiting]

- **Account sign-in / sign-out / sessions / protected routes work with no
  bookmark.** Sign-out clears the server session and this device's cached
  personal data (shared-computer safe). Compared against JIIT Pulse: Pulse's
  "instant" button is a Google identity sign-in to its own app — our equivalent
  account Google sign-in already exists.
- **Networks that block `*.neon.tech` (some Jio DNS):** the Google redirect flow
  can't complete, so the UI detects the block and steers to the **email code**,
  which works on every network and signs into the same account. **[Completed]**
- **True one-tap Google button [Awaiting]:** needs our own Google OAuth client
  (authorised origin `jiit-toppers.vercel.app`) registered with Neon Auth as the
  Google provider (currently the shared provider). Button code already supports
  it when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set.
- **My JIIT (live attendance / marks / datesheet) without the bookmark:** the
  Connect browser add-on (`extension/`, see `docs/connect-add-on.md`). The student
  presses Connect, signs in with Google on JIIT's own portal, and comes back
  connected; later portal sign-ins reconnect by themselves. **[Completed]
  [Tested]** against a stand-in for JIIT's portal; **[Awaiting]** a try with a real
  JIIT account and a store listing, which needs the owner's developer account.
  The bookmark stays for browsers without the add-on.
- **Signing out now forgets the JIIT portal session too.** Before, the next person
  on a shared computer could open the last student's live My JIIT. **[Completed]
  [Tested]**

## 5. Security

- Idempotency keys are a request fingerprint only; the table has RLS enabled.
- No secrets committed; `.claude/`, `.env.local`, `private/`, keystores excluded.
- Existing guard (`guard`, `allowAsync`, origin checks, zod validation) unchanged.
- Rate limits count each account, not everyone on the same Wi-Fi (PR #111). **[Deployed]**
- Row-level security is on for every table, but the site connects as the owner role,
  which bypasses it. Policies that hold need a separate database role. **[Not implemented]**

## 6. Testing  [Tested]

Results are recorded per pull request by the CI workflow (types, lint, unit tests,
build, then browser journeys on desktop and phone against a throwaway database).
CI passed on `main` at `0a4e4cb`, the version in production.

E2E journeys: admin Drive connect/classify/correct/re-sync/delete+restore,
forged-callback refusal, encrypted-token check, unselected-folder isolation;
student sign-in → onboard → vault → sign-out; access rules (401/404/403);
concurrent first requests → one account; shared link → moderator approval →
credited listing; community ask → answer; career submission saved once on double
send; attendance planner; 31-route no-side-scroll / no-console-error sweep.

## 7. Deployment  [Deployed]

Merging does not deploy: the Vercel project is not connected to Git. The steps are
under "Releasing" in `docs/operations.md`.

Release of 2026-12-29, about 08:05 IST:

- Backup: Neon branch `backup-before-contributor-role-2026-12-29` (`br-damp-river-bi0ypkt5`).
- Migration `20261229000100_contributor_role` applied and recorded; 8 users before and after.
- Deployment `jiit-toppers-hlzu5mc4k` of `main` at `0a4e4cb`, live at
  https://jiit-toppers.vercel.app. The one before it is `jiit-toppers-nh76oqv5i`.
- Checked live: `/api/health` ok with the schema ready; 17 pages, 5 subject pages and
  the add-on download answer 200; `/api/me`, `/api/vault` and `/api/admin/people`
  answer 401 when signed out. Signed-in pages were tested locally and in CI, not live.

## 8. Needs the owner

- Add `DATABASE_DIRECT_URL` to the repository's Actions secrets. The nightly backup
  fails without it.
- Connect `jiittoppers@gmail.com` and `jiitextra@gmail.com` at `/admin/drive`.
- Publish the Connect add-on in a browser store, set `NEXT_PUBLIC_CONNECT_ADDON_URL`,
  and try it with a real JIIT account.
- Publish the first announcements, exams, events and clubs at `/admin`.
- Own Google OAuth client in Neon Auth, for one-tap Google sign-in. Google photos already
  come through the shared client; a real Google sign-in was not made from here.
- Change the passwords that were shared in chat.

## 9. Not implemented

- Row-level security that holds without the owner role (section 5).
- Shared Redis: each server instance keeps its own cache and rate-limit counts.
- Automatic deploys: connect the Vercel project to the repository to get them.
- Optional extras from the brief: Rive-style animation.
