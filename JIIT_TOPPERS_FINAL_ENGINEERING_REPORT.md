# JIIT Toppers — Final Engineering Report

_Last updated 2026-12-31 • live: `main` at `416464d`, with PRs up to #123_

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

Everything up to PR [#122](https://github.com/Jiit-toppers/web/pull/122) is merged
and live. What is left needs the owner's own accounts (section 8).

### Added on 2026-12-28 and 2026-12-29

| Work | PR | Status |
|------|----|--------|
| My JIIT without the bookmark (Connect add-on), sign-out forgets the portal session | [#110](https://github.com/Jiit-toppers/web/pull/110) | [Completed] [Tested] [Deployed]; a real JIIT sign-in is [Awaiting] |
| Campus, branch and semester set up once; own subjects and files on the dashboard | [#112](https://github.com/Jiit-toppers/web/pull/112) | [Completed] [Tested] [Deployed] |
| Exams, syllabus and student questions on subject pages | #112 | [Completed] [Tested] [Deployed] |
| Contributor role and a People screen for admins | #112 | [Completed] [Tested] [Deployed] |
| Phone layout and contrast fixes, health check covers the new tables | #112 | [Completed] [Tested] [Deployed] |
| Text typed before a slow page finishes loading is kept (sign-in, searches, new thread) | [#113](https://github.com/Jiit-toppers/web/pull/113) | [Completed] [Tested] [Deployed] |
| After sign-in: name and Google photo, one-tap setup first, own subjects at the top | #113 | [Completed] [Tested] [Deployed] |
| Study Vault: subjects as leather books, compact picker and file rows, a place in the phone's bottom bar | #113 | [Completed] [Tested] [Deployed] |
| Class batch on the profile, and a timetable classmates in the same campus, semester and batch can share and reuse (`BatchTimetable`, migration `20261229000200_class_batch`) | #113 | [Completed] [Tested] [Deployed] |
| Attendance shield in gold and navy; its refresh button now fetches from JIIT instead of replaying an animation | #113 | [Completed] [Deployed]; the refresh needs a real JIIT session to test |
| File reader in the vault: next and previous, done, save and download without closing | [#117](https://github.com/Jiit-toppers/web/pull/117) | [Completed] [Tested] [Deployed] |
| Past papers narrowed to T1, T2, T3, mid-term or end semester | #117 | [Completed] [Tested] [Deployed] |
| Damaged addresses such as `/vault/subject/%E0%A4` answer 404 instead of crashing (seen in the live log) | #117 | [Completed] [Tested] [Deployed] |
| Dashboard shows the day and subjects at once and no longer jumps while loading | #117 | [Completed] [Tested] [Deployed] |
| Row-level security that holds for private records (`jt_student`, migration `20261229000300_student_rows`) | #117 | [Completed] [Tested], also rehearsed on a Neon test branch [Deployed] |
| Notices about one subject, shown on its page and sent only to students who take it (migration `20261229000400_subject_notices`) | #117 | [Completed] [Tested] [Deployed] |
| Breadcrumb trail on subject pages, also given to search engines | #117 | [Completed] [Tested] [Deployed] |
| Admin "Site health" screen: services, P50/P95/P99, failures, slow queries, cache hits, and a log of what the team did | #117 | [Completed] [Tested] [Deployed] |
| Every guarded API route is timed (5 of 85 routes were before); queries over 500 ms are logged without their values | #117 | [Completed] [Tested] [Deployed] |

### Released on 2026-12-31

| Work | PR | Status |
|------|----|--------|
| My JIIT connects with no bookmark at all: one recommended way per device, and import of a copied portal page or its PDF, read in the browser | [#117](https://github.com/Jiit-toppers/web/pull/117) | [Completed] [Tested] [Deployed]; the add-on with a real JIIT sign-in, and import of a real portal page, are [Awaiting] |
| Private records also check what they link to, and a limited role is ready for the site's own login (`20261229000500` to `20261229000700`) | #117 | [Completed] [Tested] [Deployed]; the site still signs in as the owner |
| The content security policy is enforced, and public `/api/health` gives status only | #117 | [Completed] [Tested] [Deployed] |
| `app/globals.css` went from 290 KB to 145 KB, and nine routes have their own loading outline | #117 | [Completed] [Deployed] |
| Fort: normal maps, wall shade, finer ground, moving water, a grade that varies | #117 | [Completed] [Deployed]; not measured again on a phone after release |
| Past papers page, attendance view, subject overview | #117 | [Completed] [Tested] [Deployed] |
| Simpler phone navigation, contributor ranks, community replies | [#122](https://github.com/Jiit-toppers/web/pull/122) | [Completed] [Tested] [Deployed] |

### Waiting to be released

| Work | PR | Status |
|------|----|--------|
| Vault branch, recently opened subjects and the hidden setup card follow the student to other devices, and leave a shared browser at sign-out | [#125](https://github.com/Jiit-toppers/web/pull/125) | [Completed] [Tested] |
| Changes from other devices also arrive when the window regains focus or the network returns; Settings names an item too large to sync | #125 | [Completed] [Tested] |
| A test fails when a tool saves something that is neither synced nor listed as device-only | #125 | [Completed] [Tested] |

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
  Browsers without the add-on import a copied portal page or its PDF instead (PR #117).
- **Signing out now forgets the JIIT portal session too.** Before, the next person
  on a shared computer could open the last student's live My JIIT. **[Completed]
  [Tested]**

## 5. Security

- Idempotency keys are a request fingerprint only; the table has RLS enabled.
- No secrets committed; `.claude/`, `.env.local`, `private/`, keystores excluded.
- Existing guard (`guard`, `allowAsync`, origin checks, zod validation) unchanged.
- Rate limits count each account, not everyone on the same Wi-Fi (PR #111). **[Deployed]**
- **One student's private records are closed to every other student by the database itself**, in
  13 tables. An earlier version of this report said this needed a new login from the owner. It does
  not: the site switches to a restricted role inside each transaction. **[Completed] [Tested] [Deployed]**
  Accounts, community, vault and admin tables still rely on the checks in the
  code (`docs/security-posture.md`).
- The public health address no longer lists speed for each route, only totals.

## 6. Testing  [Tested]

Results are recorded per pull request by the CI workflow (types, lint, unit tests,
build, then browser journeys on desktop and phone against a throwaway database).
CI passed on `main` at `690bfae`.

E2E journeys: admin Drive connect/classify/correct/re-sync/delete+restore,
forged-callback refusal, encrypted-token check, unselected-folder isolation;
student sign-in → onboard → vault → sign-out; access rules (401/404/403);
concurrent first requests → one account; shared link → moderator approval →
credited listing; community ask → answer; career submission saved once on double
send; two devices on one account (every personal item, edit, removal, offline edit,
sign-out on a shared computer); attendance planner; 31-route no-side-scroll / no-console-error sweep.

## 7. Deployment  [Deployed]

Merging does not deploy: the Vercel project is not connected to Git. The steps are
under "Releasing" in `docs/operations.md`.

Release of 2026-12-31 (PRs #116 to #122): deployment `jiit-toppers-jthxtbx7f` of
`main` at `690bfae`, whose CI (checks and browser journeys) passed.

- Backup: Neon branch `backup-before-student-rows-2026-12-31`; its row counts in five
  tables matched production.
- The five migrations ran on a copy of production first. There, a student saw only their
  own rows, could not change another student's, and saw none with no student set.
- Checked live in Microsoft Edge at desktop and phone size: 12 pages answer 200, none
  scrolls sideways, and import reads a made-up attendance page without sending it anywhere.
- The only browser error was on `/sign-in`: the network used for the check refuses
  `*.neon.tech`. The page says so and offers the email code (`docs/google-sign-in.md`).
- Not checked live: pages after signing in, and a real JIIT account.
- To go back: `vercel rollback` returns to `jiit-toppers-mca0x7i4z`, which worked with
  these migrations applied (`/api/health` checked before the release).

Later on 2026-12-31 the site was deployed twice more. `jiit-toppers-oszjktl0t` held the
unmerged branch of PR #124 (a notice on the sign-in page), before its CI had been read.
It was replaced soon after by `main` at `416464d`, and PR #124 was closed.

Release of 2026-12-29, 10:34 IST (PR #115, faster fort and fest pages): deployment
`jiit-toppers-nirev8ji1`, made in a separate session. No database change.

Release of 2026-12-29, about 09:27 IST (PR #113):

- Backup: Neon branch `backup-before-class-batch-2026-12-29` (`br-soft-credit-bizk5tp5`).
- Migration `20261229000200_class_batch` applied in one transaction and recorded; 8 users before and after.
- Deployment `jiit-toppers-17uqtusvs` of `main` at `b4ccd06`, live at
  https://jiit-toppers.vercel.app. The one before it is `jiit-toppers-hlzu5mc4k`.
- Checked live: `/api/health` ok with the schema ready, 18 pages answer 200, and
  `/api/me`, `/api/timetable/batch` and `/api/settings/export` answer 401 when signed out.
  Signed-in pages were tested locally and in CI, not live.

Release of 2026-12-29, about 08:05 IST (PR #112): backup branch
`backup-before-contributor-role-2026-12-29`, migration `20261229000100_contributor_role`,
deployment `jiit-toppers-hlzu5mc4k` of `main` at `0a4e4cb`.

## 7a. Speed

Measured on this workspace's production build with a phone profile, a 4x slower processor and
a 1.6 Mbps connection. These are lab numbers, not visitors' own.

| Page | Main text on screen | Layout shift |
|------|------|------|
| Dashboard, signed in | 1.0 s | 0 |
| Dashboard, signed out | day shown at 1.5 s (before: 3.6 s) | 0.05 (before: 0.27) |
| Study Vault, signed in | 0.8 s | 0 |
| Sign-in on a network that blocks Google | 1.2 s | 0.02 (before: 0.15) |

## 7b. Code analysis

| Tool | Result |
|------|------|
| `knip` | One unused file, removed (`components/shell/nav-groups.tsx`). Its other two reports were wrong: `parse-csv.mjs` and `sw.js` are in use. About 100 exports are used only inside their own file or not at all; left alone |
| `jscpd` | 0.31% duplicated lines (14 short pieces); nothing worth merging |
| `madge` | No circular imports |
| Bundle | The one very large file (6 MB) is the optional on-device AI, downloaded only when a student turns it on |
| `npm audit` | No known vulnerabilities |
| `vite-bundle-visualizer`, `react-scan` | Not run. The first is for Vite, which this project does not use; the second needs a person using the site in a development build |

## 8. Needs the owner

- Add `DATABASE_DIRECT_URL` to the repository's Actions secrets. The nightly backup
  fails without it.
- Connect `jiittoppers@gmail.com` and `jiitextra@gmail.com` at `/admin/drive`.
- Publish the Connect add-on in a browser store, set `NEXT_PUBLIC_CONNECT_ADDON_URL`,
  and try it with a real JIIT account.
- Publish the first announcements, exams, events and clubs at `/admin`.
- Own Google OAuth client in Neon Auth: four steps in `docs/google-sign-in.md`. Google photos already
  come through the shared client; a real Google sign-in was not made from here.
- Change the passwords that were shared in chat.

## 9. Not implemented

- A database login for the site that is not the owner, so the remaining tables are covered too (section 5).
- Shared Redis: each server instance keeps its own cache and rate-limit counts.
- Automatic deploys: connect the Vercel project to the repository to get them.
- Optional extras from the brief: Rive-style animation.
