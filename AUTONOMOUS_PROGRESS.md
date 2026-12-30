# AUTONOMOUS_PROGRESS.md — JIIT Toppers Engineering Execution

**Branch:** `feat/sandook-study-vault`
**Base Checkpoint Commit:** `bbec884` (`chore: checkpoint Sandooks, Arc Reactor, glass UI & New Year castle/village lights`)
**Local Server:** `http://localhost:3005` (`npx next start --port 3005`)
**Remote Push / Deploy:** Held locally per explicit instruction (`dont push anything show everything in local host and save our earlier changes`).

---

## Completed Milestones
- [x] **Checkpoint & Preservation**: Saved decided UI (3D Jewel Treasure Sandooks on `/vault`, Mark-85 Chamfered Triangle Arc Reactor on `/dashboard`, 840px 4-corner filigree hero `.launch-stage`, frosted bottom dock, 3D cursor parallax, New Year snow & castle/village lighting through Jan 10, light/dark glass styling) in commit `bbec884`.
- [x] **Phase 1 — Live Multi-Route Audit (`1280x800` & `390x844`)**: Audited 16 routes and logged concrete console, network (`503`/`500`), missing route (`404 /today`), overflow, contrast, chevron, and skeleton bugs.
- [x] **Phase 2 — P0 Resilience, Caching & Route Fixes**:
  - `lib/ai-pet-bridge` integration in `components/assistant/topper-pet.tsx`: routed Ask Topper through `endpoint ?? '/api/assistant'` instead of hardcoding `/api/assistant/rag`; `/api/assistant/rag` now returns `503 RAG_NOT_CONFIGURED` instead of `500`.
  - `lib/server/weather.ts`, `app/api/weather/route.ts`, `lib/world/world-prefs.ts`: added distributed Redis + memory caching (`weather:jiit-noida:v1` fresh 15m + `weather:jiit-noida:stale:v1` stale 6h fallback); `/api/weather` returns HTTP `200` `{ available: false }` cleanly when offline while `loadCampusWeather()` still returns `null` for `/status`.
  - `lib/server/vault-index.ts`: added Redis cache (`vault:index:v1`) + distributed `clearVaultIndex()` invalidation across instances.
  - `lib/server/rooms.ts` & `app/api/rooms/route.ts`: fixed campus cache key mismatch (`forgetCampusRooms()` now invalidates `'62'` and `'128'` plus legacy `'SECTOR_62'`/`'SECTOR_128'`), and `/api/rooms` returns HTTP `200 { configured: false }` when `DATABASE_URL` is unset.
  - `lib/server/academic-cache.ts` & `app/api/academic/terms/**`: added per-user Redis academic term caching (`academic:terms:v1:<userId>`, TTL 120s) with `forgetUserAcademics()` invalidation on every POST/PATCH/DELETE across terms, subjects, grades, attendance, and imports.
  - `app/(site)/today/page.tsx` & `app/(site)/error.tsx`: added `/today` -> `/dashboard` redirect and route-group error boundary inside the glass shell with client error telemetry reporting.
- [x] **Phase 3 — UI/UX, Accessibility & Mobile Polish (Preserving Decided UI)**:
  - `components/shell/site-header.tsx`: shared `<BrandCrest />` SVG in mobile `#mobile-drawer` fixing dark-on-dark badge contrast.
  - `components/today/today-board.tsx`: structured `.skeleton` shimmer cards replacing flat empty rectangle during initial hydration.
  - `components/vault/subject-card.tsx` & `components/vault/subject-finder.tsx`: rendered `JIIT CORE` fallback code pill for subjects with hidden placeholder IDs; standardized `Sort` dropdown on `.select.select-sm`.
  - `components/calendar/almanac.css`, `components/assistant/topper-pet.css`, `app/globals.css`: fixed mobile `/calendar` KPI strip into a 2x2 non-clipping grid (`right <= 378px`), prevented `<select>` 2-line wrapping and native arrow duplication, widened non-region `.page-head-text` to match full container width (`/vault/subject/*`), lifted `.topper-anchor` clear of `.tabbar` `"More"` & mobile card controls.
- [x] **Phase 4 — Verification & Testing**: Added `tests/resilience-and-cache.test.mjs`, ran security scan, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and verified all 8 fixed flows live on `http://localhost:3005`.

## External Blockers / Manual Authorisations
- `DATABASE_URL` / `DIRECT_URL` + `prisma db push` + `prisma/rls.sql` (Neon PostgreSQL)
- `NEON_AUTH_BASE_URL` / `NEON_AUTH_COOKIE_SECRET` / `GOOGLE_SIGNIN_*` (Google OAuth sign-in & Classroom)
- `DRIVE_VAULT_CLIENT_ID`, `DRIVE_VAULT_CLIENT_SECRET`, and OAuth consent from `jiittoppers@gmail.com` / `jiitextra@gmail.com`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (distributed Redis)
- `RAG_API_URL` (optional external Flask RAG backend) / `AI_GATEWAY_API_KEY` (optional hosted LLM)
