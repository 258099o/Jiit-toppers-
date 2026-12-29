import { createPending } from './shared-metrics.mjs';

const REDACT_KEYS = /(pass(word)?|token|secret|cookie|authorization|apikey|api_key|database_url|credential)/i;
const MAX_SAMPLES_PER_ROUTE = 200;

/** Returns a safe request ID from incoming headers or generates a fresh UUID. */
export function getOrCreateRequestId(headers) {
  const raw = headers?.get?.('x-request-id') ?? headers?.['x-request-id'];
  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (/^[A-Za-z0-9._-]{8,64}$/.test(clean)) return clean;
  }
  return globalThis.crypto.randomUUID();
}

/** Recursively redacts sensitive fields and makes arbitrary metadata JSON-safe. */
export function redactMeta(value, depth = 0, seen = new WeakSet()) {
  if (value == null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 497)}...` : value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'undefined' || typeof value === 'function' || typeof value === 'symbol') return '[UNSERIALIZABLE]';
  if (depth >= 4) return '[MAX_DEPTH]';
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, 20).map(item => redactMeta(item, depth + 1, seen));
  }

  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (REDACT_KEYS.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      try {
        out[key] = redactMeta(item, depth + 1, seen);
      } catch {
        out[key] = '[UNSERIALIZABLE]';
      }
    }
  }
  return out;
}

/** Emits a single-line structured JSON log record. */
export function logStructured(entry, sink) {
  if (process.env.NODE_ENV === 'test' && !sink) return null;
  const record = {
    ts: new Date().toISOString(),
    level: entry.level ?? 'info',
    event: entry.event ?? 'app.event',
    ...(entry.requestId ? { requestId: entry.requestId } : {}),
    ...(entry.route ? { route: entry.route } : {}),
    ...(typeof entry.status === 'number' ? { status: entry.status } : {}),
    ...(typeof entry.durationMs === 'number' ? { durationMs: Math.round(entry.durationMs * 100) / 100 } : {}),
    ...(entry.meta ? { meta: redactMeta(entry.meta) } : {}),
  };
  const line = JSON.stringify(record);
  if (sink) {
    sink(line, record.level);
  } else if (record.level === 'error') {
    console.error(line);
  } else if (record.level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
  return record;
}

const latencyStore = globalThis.__jtLatencyStore ?? {
  routes: new Map(),
};
if (!globalThis.__jtLatencyStore) {
  globalThis.__jtLatencyStore = latencyStore;
}

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(sortedValues.length - 1, Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1));
  return Math.round(sortedValues[idx] * 100) / 100;
}

/** The same counts, kept until `figures.ts` adds them to the shared ones. */
export const sharedPending = globalThis.__jtSharedPending ?? createPending();
globalThis.__jtSharedPending = sharedPending;

/** Records one route invocation duration and HTTP status into a bounded ring buffer. */
export function recordRouteLatency(route, durationMs, status = 200) {
  if (!route || typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) return;
  let bucket = latencyStore.routes.get(route);
  if (!bucket) {
    if (latencyStore.routes.size >= 150) {
      const oldestKey = latencyStore.routes.keys().next().value;
      if (oldestKey) latencyStore.routes.delete(oldestKey);
    }
    bucket = { samples: [], count: 0, errors: 0 };
    latencyStore.routes.set(route, bucket);
  }
  bucket.count += 1;
  if (status >= 500) bucket.errors += 1;
  bucket.samples.push(durationMs);
  if (bucket.samples.length > MAX_SAMPLES_PER_ROUTE) bucket.samples.shift();
  sharedPending.route(route, durationMs, status >= 500);
}

const failedRequests = globalThis.__jtFailedRequests ?? new Set();
globalThis.__jtFailedRequests = failedRequests;

/** Remembers that this request was answered with an error, for whoever is timing it. */
export function markRequestFailed(requestId) {
  if (!requestId) return;
  if (failedRequests.size >= 500) failedRequests.delete(failedRequests.values().next().value);
  failedRequests.add(requestId);
}

/** Whether the request failed, asked once. */
export const takeRequestFailed = requestId => failedRequests.delete(requestId);

/** Returns P50/P95/P99 latency summaries across tracked routes. */
export function getLatencyStats() {
  const allSamples = [];
  let totalCount = 0;
  let totalErrors = 0;
  const routes = {};

  for (const [route, bucket] of latencyStore.routes.entries()) {
    totalCount += bucket.count;
    totalErrors += bucket.errors;
    allSamples.push(...bucket.samples);
    const sorted = [...bucket.samples].sort((a, b) => a - b);
    routes[route] = {
      count: bucket.count,
      errors: bucket.errors,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      maxMs: sorted.length ? Math.round(sorted[sorted.length - 1] * 100) / 100 : 0,
    };
  }

  allSamples.sort((a, b) => a - b);
  return {
    totalCount,
    totalErrors,
    p50Ms: percentile(allSamples, 50),
    p95Ms: percentile(allSamples, 95),
    p99Ms: percentile(allSamples, 99),
    routes,
  };
}

export function resetLatencyStats() {
  latencyStore.routes.clear();
}

const runtime = globalThis.__jtRuntime ?? { since: Date.now(), cacheHits: 0, cacheMisses: 0, queries: [], queryCount: 0, slowQueries: 0, failures: 0 };
if (!globalThis.__jtRuntime) globalThis.__jtRuntime = runtime;

const MAX_QUERY_SAMPLES = 500;
export const SLOW_QUERY_MS = 500;

export function recordCacheRead(hit) {
  if (hit) runtime.cacheHits += 1;
  else runtime.cacheMisses += 1;
  sharedPending.cache(hit);
}

/** One database query. Returns true when it was slow enough to be worth logging. */
export function recordQuery(durationMs) {
  if (!Number.isFinite(durationMs) || durationMs < 0) return false;
  runtime.queryCount += 1;
  runtime.queries.push(durationMs);
  if (runtime.queries.length > MAX_QUERY_SAMPLES) runtime.queries.shift();
  const slow = durationMs >= SLOW_QUERY_MS;
  if (slow) runtime.slowQueries += 1;
  sharedPending.query(durationMs, slow);
  return slow;
}

/** An answer the site could not give: an unreachable database or an unexpected error. */
export function recordFailure() {
  runtime.failures += 1;
  sharedPending.failure();
}

/** What this server has seen since it started. Other servers keep their own numbers. */
export function getRuntimeStats() {
  const reads = runtime.cacheHits + runtime.cacheMisses;
  const sorted = [...runtime.queries].sort((a, b) => a - b);
  return {
    since: runtime.since,
    failures: runtime.failures,
    cache: { reads, hitPercent: reads ? Math.round((runtime.cacheHits / reads) * 100) : null },
    database: { count: runtime.queryCount, slow: runtime.slowQueries, p50Ms: percentile(sorted, 50), p95Ms: percentile(sorted, 95), p99Ms: percentile(sorted, 99) },
  };
}

/** `/api/admin/people/cmx3…` and its neighbours are one route, so ids become `[id]`. */
export function routeOf(pathname) {
  return pathname.split('/').map(part => (/^(?=.*\d)[A-Za-z0-9_-]{16,}$/.test(part) || /^\d+$/.test(part) ? '[id]' : part)).join('/');
}
