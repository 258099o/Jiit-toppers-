import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { sendAiPetMessage } from '../lib/ai-pet-bridge.mjs';

const ROOT = process.cwd();
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Topper assistant falls back cleanly when custom endpoint returns 500 or 503', async () => {
  for (const status of [500, 503]) {
    const res = await sendAiPetMessage({
      prompt: 'What is in the mess menu and attendance?',
      section: 'home',
      customEndpoint: '/api/assistant',
      fetchImpl: async () => ({
        ok: false,
        status,
        json: async () => ({ error: 'UNAVAILABLE' }),
      }),
    });
    assert.equal(res.mode, 'local_preview');
    assert.match(res.reply, /75%|My JIIT/i);
  }
});

test('TopperPet uses endpoint fallback /api/assistant instead of hardcoding unconfigured RAG route', () => {
  const petSrc = read('components/assistant/topper-pet.tsx');
  assert.match(petSrc, /customEndpoint:\s*endpoint\s*\?\?\s*['"]\/api\/assistant['"]/);

  const ragRoute = read('app/api/assistant/rag/route.ts');
  assert.match(ragRoute, /RAG_NOT_CONFIGURED/);
  assert.match(ragRoute, /status:\s*503/);
});

test('Redis/in-memory cache & invalidation contracts exist across weather, vault, rooms, and academics', () => {
  const roomsSrc = read('lib/server/rooms.ts');
  assert.match(roomsSrc, /keyFor\(['"]62['"]\)/);
  assert.match(roomsSrc, /keyFor\(['"]128['"]\)/);

  const weatherSrc = read('lib/server/weather.ts');
  assert.match(weatherSrc, /WEATHER_FRESH_KEY/);
  assert.match(weatherSrc, /WEATHER_STALE_KEY/);
  assert.match(weatherSrc, /cacheGetJson/);
  assert.match(weatherSrc, /cacheSetJson/);

  const vaultSrc = read('lib/server/vault-index.ts');
  assert.match(vaultSrc, /VAULT_CACHE_KEY/);
  assert.match(vaultSrc, /cacheDelete\(VAULT_CACHE_KEY\)/);

  const academicCacheSrc = read('lib/server/academic-cache.ts');
  assert.match(academicCacheSrc, /forgetUserAcademics/);

  const termsRoute = read('app/api/academic/terms/route.ts');
  assert.match(termsRoute, /getCachedAcademicTerms/);
  assert.match(termsRoute, /setCachedAcademicTerms/);
  assert.match(termsRoute, /forgetUserAcademics/);
});

test('Offline-resilient API routes and /today redirect + (site) error boundary exist', () => {
  const weatherApi = read('app/api/weather/route.ts');
  assert.match(weatherApi, /available:\s*false/);

  const roomsApi = read('app/api/rooms/route.ts');
  assert.match(roomsApi, /isDatabaseConfigured/);
  assert.match(roomsApi, /configured:\s*false/);

  assert.match(read('app/(site)/today/page.tsx'), /redirect\(['"]\/dashboard['"]\)/);
  assert.match(read('app/(site)/error.tsx'), /reset/);
});

test('Portal client/server fixes match ktjiit payload & world uses castle mashaals + balanced fireworks', () => {
  const portalSrc = read('lib/server/portal.ts');
  assert.match(portalSrc, /syncClockSkew/);
  assert.match(portalSrc, /value:\s*\{\s*instituteid:\s*ctx\.instituteId\s*\}/);
  assert.match(portalSrc, /portalEmptyFallback/);
  assert.match(portalSrc, /PORTAL_PROXY_URL/);
  assert.match(portalSrc, /isKnownNoDataReply/);
  const attendanceMetaBlock = portalSrc.slice(portalSrc.indexOf('export async function attendanceMeta'), portalSrc.indexOf('export async function attendance('));
  assert.doesNotMatch(attendanceMetaBlock, /PORTAL_REJECTED[\s\S]*SESSION_EXPIRED/);
  assert.match(attendanceMetaBlock, /PORTAL_REJECTED/);

  const festivalSrc = read('components/world/festival-scenes.ts');
  assert.match(festivalSrc, /function mashaals\(/);
  assert.doesNotMatch(festivalSrc, /castleStrands/);

  const canvasSrc = read('components/world/festival-canvas.ts');
  assert.doesNotMatch(canvasSrc, /case 'newyear':[^\n]*lightString/);
  assert.match(canvasSrc, /b % 2 === 0/);
});
