# JIIT Toppers Final Engineering Report

**Project:** JIIT Toppers (`jiit-toppers@2.0.0`, Next.js `16.5.3`, React `19.2.0`, Prisma `6.16.0`, TypeScript, Upstash Redis REST)
**Branch:** `feat/sandook-study-vault`
**Local Production URL:** `http://localhost:3005`
**Commits Created Locally (Not Pushed):**
1. `bbec884` — `chore: checkpoint Sandooks, Arc Reactor, glass UI & New Year castle/village lights`
2. `65469a4` — `feat(cache,api): add Redis caching, invalidation, offline fallbacks and /today route`
3. `4ae658a` — `fix(ui): fix Topper routing, mobile calendar KPIs, selects, skeletons and drawer crest`

---

## Executive Summary
Per the explicit constraint to **keep everything local (`http://localhost:3005`), preserve earlier approved UI, and not push/deploy remotely**, the autonomous engineering pass focused on eliminating live runtime errors, adding distributed Redis caching and cache invalidation across backend modules, hardening fallback behavior for unconfigured external services, adding a missing route & error boundary, and polishing mobile/desktop layout edge cases discovered in a full multi-route headless browser audit.

## Screens & Routes Updated / Added
- `/` — Fixed Topper Ask-Bar / Assistant routing via `/api/assistant` (`200 OK`) and offline weather handling (`200 OK`), while preserving the `840px` 4-corner ornate hero box, frosted dock, 3D cursor parallax, and New Year village/castle lights.
- `/today` (**New**) — Redirects cleanly to `/dashboard` (prevents `404`).
- `app/(site)/error.tsx` (**New**) — In-shell route-group error boundary with recovery reset and structured error telemetry (`POST /api/telemetry/error`).
- `/dashboard` — Added structured shimmer `.skeleton` layout in `components/today/today-board.tsx`; preserved the Mark-85 Arc Reactor subject attendance HUD and separated the Topper FAB clear of the bottom dock.
- `/vault` & `/vault/subject/[slug]` — Added `JIIT CORE` fallback pill on placeholder-coded courses so all Sandooks stay balanced; standardized `Sort` selector styling; widened non-region `.page-head-text` to `100%` container width on desktop (`1136px`).
- `/calendar` — Reflowed mobile `.cal-kpis` into a `2x2` grid (`right <= 378px`) eliminating horizontal clipping on `390x844`; enforced single-line `.select` rendering (`45.55px` height).
- `/rooms` & `/api/rooms` — Added non-503 unconfigured-DB JSON response (`configured: false`, HTTP `200`) and fixed campus cache key invalidation (`62`, `128`).
- Mobile Navigation Drawer (`#mobile-drawer`) — Replaced dark-on-dark plain-text `"JT"` mark with shared `<BrandCrest />` SVG shield.

## Database, Cache & Security Engineering Status
- **Existing Schema & RLS:** `prisma/schema.prisma` (`User`, `AcademicTerm`, `StudentSubject`, `GradeRecord`, `AttendanceSnapshot`, `AcademicImport`, `DriveAccount`, `DriveFolder`, `DriveFile`, `RoomShare`, `VaultVote`) and `prisma/rls.sql` preserved without destructive changes.
- **Redis Caching Added:**
  - `lib/server/weather.ts` (`weather:jiit-noida:v1` + `weather:jiit-noida:stale:v1`)
  - `lib/server/vault-index.ts` (`vault:index:v1` + distributed `clearVaultIndex()`)
  - `lib/server/academic-cache.ts` + `app/api/academic/terms/**` (`academic:terms:v1:<userId>`, invalidated on every term/subject/grade/attendance/import mutation)
  - `lib/server/rooms.ts` (`rooms:v1:62` & `rooms:v1:128` cache invalidation fix)
- **API Boundary Checks:** `/api/assistant/rag` returns `503 RAG_NOT_CONFIGURED` instead of `500` when `RAG_API_URL` is absent; `/api/weather` and `/api/rooms` return clean offline JSON (`200`) when external network or DB env vars are absent locally, while `loadCampusWeather()` in `lib/server/status.ts` continues reporting truthful status (`down` on `/status`).

## Verification Outputs (Observed Directly)
- **Command `npm test` (`node --test`):** `496` tests ran (`495` pass, `0` fail, `1` skipped — DB idempotency integration test skipped without `E2E_DATABASE_URL`).
- **Command `npm run typecheck` (`tsc --noEmit`):** Exit `0`.
- **Command `npm run lint` (`eslint .`):** Exit `0`.
- **Command `npm run build` (`next build`):** Exit `0` in `14s`.
- **Playwright Full Suite (`playwright.config.mjs`):** Not run (requires `E2E_DATABASE_URL` per project config; PostgreSQL / Docker are not installed in this environment). Live multi-viewport browser QA was executed instead against the built server on `http://localhost:3005` via headless Chromium at `1280x800` and `390x844`, passing all 8 targeted flows with `0` console errors.

## Remaining Manual Authorisations & External Setup
To light up all external cloud integrations in staging/production:
1. **PostgreSQL & RLS:** Set `DATABASE_URL` and `DIRECT_URL`, run `npx prisma db push` and apply `prisma/rls.sql`.
2. **Authentication:** Configure `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, and `GOOGLE_SIGNIN_CLIENT_ID` / `GOOGLE_SIGNIN_CLIENT_SECRET`.
3. **Google Drive Study Vault (`jiittoppers@gmail.com` / `jiitextra@gmail.com`):** Configure `DRIVE_VAULT_CLIENT_ID`, `DRIVE_VAULT_CLIENT_SECRET`, encryption key, and complete Google OAuth consent via `/admin/drive`.
4. **Redis & Optional AI/Telemetry:** Set `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and optionally `RAG_API_URL` / `AI_GATEWAY_API_KEY` / `ERROR_TRACKING_WEBHOOK_URL`.
5. **Remote Push & Deploy:** Held locally per explicit instruction; inspect `git log -n 4` on `feat/sandook-study-vault` before pushing to remote or deploying.
