# JIIT Toppers Engineering Report

**Repository:** `/Users/devgarg/.gemini/antigravity/scratch/jiit-hackathon-hub/Jiit-toppers-`
**Branch:** `feat/sandook-study-vault`
**Local Verification URL:** `http://localhost:3005`
**Remote Push / Deploy:** Held locally per explicit instruction (`dont push anything show everything in local host and save our earlier changes`).

## Commit History
- `bbec884` — `chore: checkpoint Sandooks, Arc Reactor, glass UI & New Year castle/village lights`
- `65469a4` — `feat(cache,api): add Redis caching, invalidation, offline fallbacks and /today route`
- `4ae658a` — `fix(ui): fix Topper routing, mobile calendar KPIs, selects, skeletons and drawer crest`

---

## Status Classification
- **Completed & Verified Locally:** All items in Sections 1–6 below (typechecked, linted, unit-tested, production-built, and browser-verified at `1280x800` and `390x844` on `http://localhost:3005`).
- **Awaiting Manual Authorisation / Environment Configuration:** PostgreSQL (`DATABASE_URL` / `DIRECT_URL`), Neon/Google OAuth (`NEON_AUTH_*`, `GOOGLE_SIGNIN_*`), Upstash Redis (`UPSTASH_REDIS_REST_*`), Google Drive Vault OAuth (`DRIVE_VAULT_CLIENT_*`, `jiittoppers@gmail.com`, `jiitextra@gmail.com`), and optional hosted AI (`RAG_API_URL`, `AI_GATEWAY_API_KEY`).
- **Not Executed (By Constraint):** `git push`, GitHub PR creation/merge, and Vercel production deployment (held locally per user instruction).

---

## 1. Bugs Fixed
- **Topper Assistant HTTP 500 (`components/assistant/topper-pet.tsx`, `app/api/assistant/rag/route.ts`):** `TopperPet` previously hardcoded `customEndpoint: "/api/assistant/rag"`, which returned HTTP `500` when `RAG_API_URL` was unset. Updated `TopperPet` to route through `endpoint ?? "/api/assistant"` and updated `/api/assistant/rag` to return `503 { error: 'RAG_NOT_CONFIGURED' }`. Verified live `"mess menu"` prompt -> `POST /api/assistant` HTTP `200`.
- **Weather `503` Noise (`lib/server/weather.ts`, `app/api/weather/route.ts`, `lib/world/world-prefs.ts`):** Added Redis/memory caching + stale fallback (`weather:jiit-noida:v1` / `weather:jiit-noida:stale:v1`). `/api/weather` now returns HTTP `200 { available: false }` when offline while `loadCampusWeather()` continues returning `null` so `/status` remains accurate.
- **Unconfigured Rooms `503` (`app/api/rooms/route.ts`):** Returns HTTP `200 { rooms: [], teachers: [], contributors: 0, configured: false }` when `DATABASE_URL` is unset while keeping HTTP `503` for genuine DB runtime failures.
- **Rooms Cache Invalidation Mismatch (`lib/server/rooms.ts`):** `forgetCampusRooms()` invalidated `'SECTOR_62'`/`'SECTOR_128'` even though `CAMPUSES` queries/keys use `'62'` and `'128'`. Now invalidates `'62'`, `'128'`, `'SECTOR_62'`, and `'SECTOR_128'`.
- **`/today` 404 (`app/(site)/today/page.tsx`):** Added redirect from `/today` to `/dashboard`.
- **Route-Group Error Handling (`app/(site)/error.tsx`):** Added an in-shell glass error boundary with `reset()` retry, `Home` navigation, and non-blocking `POST /api/telemetry/error` logging.

## 2. Caching, Performance & Architecture Improvements
- **Redis + Memory Caching in `lib/server/vault-index.ts`:** Shared `vault:index:v1` cache via `cacheGetJson` / `cacheSetJson` (`60s` when complete, `5s` when partial) with `clearVaultIndex()` clearing both local memory and `cacheDelete('vault:index:v1')`.
- **Per-User Academic Caching (`lib/server/academic-cache.ts`, `app/api/academic/terms/**`):** Cached `GET /api/academic/terms` under `academic:terms:v1:<userId>` (`120s` TTL) and wired `forgetUserAcademics(auth.user.id)` across term deletion, subjects (`POST`/`PATCH`/`DELETE`), attendance (`POST`/`DELETE`), grades (`POST`/`DELETE`), and CSV imports (`POST`/`DELETE`).

## 3. UI/UX & Responsive Improvements (Preserving Decided UI)
Preserved the existing 3D Jewel Treasure Sandooks (`/vault`), Mark-85 Chamfered Triangle Arc Reactor (`/dashboard`), `840px` 4-corner ornate hero box, frosted bottom dock, cursor parallax, and New Year snow/lighting through Jan 10:
- **Mobile Calendar KPIs (`components/calendar/almanac.css`):** Changed mobile `<= 720px` `.cal-shell .cal-kpis` into a balanced 2x2 grid (`right <= 378px` inside `390px` viewport, eliminating off-edge clipping).
- **Dropdown Controls (`app/globals.css`, `components/vault/subject-finder.tsx`):** Enforced `appearance: none` / `-moz-appearance: none` + `::-ms-expand { display: none; }` and single-line `white-space: nowrap; text-overflow: ellipsis;` on `.select`, eliminating 2-line select wrapping on `/calendar` and `/vault`, and switched Vault's `Sort` control to `.select.select-sm`.
- **Mobile Drawer Brand Contrast (`components/shell/site-header.tsx`):** Extracted shared `<BrandCrest />` with `useId()` gradient IDs and rendered it inside `#mobile-drawer`.
- **Subject Header Alignment & Sandook Badge Balance (`app/globals.css`, `components/vault/subject-card.tsx`):** Stretched non-region `.page-head-inner > .page-head-text` to `width: 100%` (verified `1136px` full alignment on `/vault/subject/data-structures`) and added `JIIT CORE` fallback pill when `subject.code` is null.
- **Topper Owl / Bottom Dock Clearance (`components/assistant/topper-pet.css`):** Raised `.topper-anchor` clear of the frosted bottom dock (`bottom: 84px` desktop, `calc(... + 84px)` mobile) so `"More"` and mobile bottom card actions remain unobstructed.
- **Hydration Skeletons (`components/today/today-board.tsx`):** Replaced the flat empty placeholder before mount with structured `.skeleton` shimmer blocks matching the header, Arc Reactor card, and split panels.

## 4. Verification Summary
- **Security Hygiene Scan:** `499` files scanned under `app/`, `lib/`, `components/` (`eval`/`new Function`: `0`, `dangerouslySetInnerHTML`: `2` existing JSON-LD/theme-init usages). `npm audit` could not contact `registry.npmjs.org` (offline policy `403`).
- **Tests (`npm test`):** `496` tests executed via `node --test`: `495` pass, `0` fail, `1` skipped (`tests/resource-idempotency.integration.test.mjs`, skipped without `E2E_DATABASE_URL`/`DATABASE_URL`), including 4 new regression tests in `tests/resilience-and-cache.test.mjs`.
- **Typecheck & Lint:** `npm run typecheck` (`tsc --noEmit`) passed with 0 errors; `npm run lint` (`eslint .`) passed with 0 errors.
- **Production Build:** `npm run build` (`next build`, Next.js `16.5.3` Turbopack) exited 0 in `14s` cleanly compiling all routes including `/today`.
- **Live Browser Verification (`http://localhost:3005`, `1280x800` & `390x844`):** Verified `0` console errors, HTTP `200` on `/`, `/api/weather`, `POST /api/assistant` (`"mess menu"`), `/today -> /dashboard`, `/vault`, `/vault/subject/data-structures`, `/calendar`, `/rooms` + `/api/rooms?campus=62`, and mobile `#mobile-drawer` (`scrollWidth === 390px` on all checked mobile views).
