# JIIT Toppers — Final Engineering Report

_Autonomous run • 2026-12-28 • Branch `feat/launch-finish` • Base HEAD `81aebf0`_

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

Commit `8f875f0` is pushed to `origin/feat/launch-finish`; PR
[#106](https://github.com/Jiit-toppers/web/pull/106) is open against `main`; and
the two additive migrations are applied and verified on the production Neon
branch. The only remaining step is the owner merging PR #106 so Vercel deploys
the code — I do not merge PRs or push to `main`.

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
- Shared-Wi-Fi rate-limit softening (per-session plus a higher per-IP ceiling)
  is designed and **[Not implemented]** this run.

## 6. Testing  [Tested]

```
npx tsc --noEmit        # clean
npx eslint .            # clean
npx next build          # succeeds
npm test                # 390 passed, 1 skipped, 0 failed (391)
node e2e.cjs            # 18 passed, 0 failed (desktop + phone, Edge)
```

E2E journeys: admin Drive connect/classify/correct/re-sync/delete+restore,
forged-callback refusal, encrypted-token check, unselected-folder isolation;
student sign-in → onboard → vault → sign-out; access rules (401/404/403);
concurrent first requests → one account; shared link → moderator approval →
credited listing; community ask → answer; career submission saved once on double
send; attendance planner; 31-route no-side-scroll / no-console-error sweep.

## 7. Deployment  [Deployed: schema] · [Awaiting: code merge]

Done this run:

1. **Pushed** commit `8f875f0` → `origin/feat/launch-finish` (`78e700f..8f875f0`).
2. **Opened PR** [#106](https://github.com/Jiit-toppers/web/pull/106) → `main`
   (5 commits, 69 files).
3. **Snapshot** `snap-dark-bird-biwbs0tn` ("before-migrations-2026-12-28") on
   prod branch `br-patient-dew-bi0ehexy`, then applied both additive migrations
   (`drive_vault`, `idempotency_records`) with `prisma migrate deploy`. Verified:
   `DriveAccount`, `DriveFolder`, `DriveFile`, `VaultVote`, `IdempotencyRecord`
   all present with RLS enabled. Schema is now ahead of code (safe expand phase).

Remaining (owner): merge PR #106 so Vercel deploys the code; then verify
`/api/health`, sign-in, a community post (should no longer 503), and mobile
layouts, and check logs. CI check status could not be read from this session
(`gh` is not installed, so the app could not bind the PR for auto-watch).

Production facts observed this run: project `jiit-toppers` (Vercel team
`jyc-website`), domain `https://jiit-toppers.vercel.app`, Neon project
`bitter-boat-57555122`; health 200, `cache: memory`, Google provider = shared,
trusted domain = the production origin.

## 8. Remaining blockers / required manual authorisations

- Merge PR #106 so Vercel deploys the code (push, PR and the production migration are done).
- Google Cloud + Neon: own OAuth client for one-tap sign-in; Drive API + consent
  for the two vault accounts.
- Publish the Connect add-on in a browser store and set `NEXT_PUBLIC_CONNECT_ADDON_URL`.
- A real JIIT test account to verify live attendance/marks (never stored).

## 9. Next recommended improvements

Wire E2E into CI; shared-Wi-Fi rate limits; dashboard/subject/profile gaps
(add campus to the profile form, contributor + community journeys); UI, mobile
and accessibility polish; performance pass (knip/madge, bundle, images);
health-check coverage for the new tables.
