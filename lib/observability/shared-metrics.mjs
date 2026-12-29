/**
 * Figures shared by every server, as counters in one Redis hash per hour. Counters add up whoever
 * writes them, so no server needs to read before it writes. Times are kept as a histogram: a
 * percentile read back from it is an estimate, never further out than the width of its bucket.
 *
 * Fields: `r|<route>|<bucket>` and `r|<route>|e` (answers and 5xx answers), `q|<bucket>` and `q|s`
 * (database queries and slow ones), `c|h` and `c|m` (cache hits and misses), `f` (failures).
 */
const BOUNDS_MS = [10, 25, 50, 100, 200, 350, 500, 750, 1000, 1500, 2500, 5000, 10_000, 20_000];
const MAX_ROUTES = 60;
/** Reached only by a flood of made-up addresses; past it they are counted together as `other`. */
export const MAX_FIELDS = 1500;
export const HOURS_SHOWN = 24;
export const HOUR_TTL_SECONDS = (HOURS_SHOWN + 2) * 3600;
const HOUR_MS = 3_600_000;

export const hourKey = at => `jt:metrics:v1:${Math.floor(at / HOUR_MS)}`;
/** The keys that hold the last 24 hours, newest first. */
export const recentHourKeys = now => Array.from({ length: HOURS_SHOWN }, (_, back) => hourKey(now - back * HOUR_MS));

const bucketOf = ms => {
  const index = BOUNDS_MS.findIndex(bound => ms <= bound);
  return index === -1 ? BOUNDS_MS.length : index;
};

/** Counts waiting to be sent. Its size is bounded whatever is recorded and however long sending fails. */
export function createPending() {
  let counts = new Map();
  const routes = new Set();
  const add = field => counts.set(field, (counts.get(field) ?? 0) + 1);
  return {
    route(name, ms, failed) {
      const clean = name.replaceAll('|', '_').slice(0, 120);
      if (!routes.has(clean) && routes.size < MAX_ROUTES) routes.add(clean);
      const route = routes.has(clean) ? clean : 'other';
      add(`r|${route}|${bucketOf(ms)}`);
      if (failed) add(`r|${route}|e`);
    },
    query(ms, slow) { add(`q|${bucketOf(ms)}`); if (slow) add('q|s'); },
    cache(hit) { add(hit ? 'c|h' : 'c|m'); },
    failure() { add('f'); },
    size: () => counts.size,
    /** Hands over everything counted so far and starts again from nothing. */
    take() { const taken = [...counts]; counts = new Map(); return taken; },
  };
}

/** Adds the counts in one step and renews the hour's expiry. KEYS: hash. ARGV: ttl, field limit, then field and count pairs. */
export const ADD_COUNTS = `
local size = redis.call('HLEN', KEYS[1])
for i = 3, #ARGV, 2 do
  local field = ARGV[i]
  if size >= tonumber(ARGV[2]) and redis.call('HEXISTS', KEYS[1], field) == 0 then
    field = string.gsub(field, '^r|.*|', 'r|other|')
  end
  if redis.call('HINCRBY', KEYS[1], field, ARGV[i + 1]) == tonumber(ARGV[i + 1]) then size = size + 1 end
end
redis.call('EXPIRE', KEYS[1], ARGV[1])
return size`;

export const addCountsCommand = (taken, now) => ['EVAL', ADD_COUNTS, 1, hourKey(now), HOUR_TTL_SECONDS, MAX_FIELDS, ...taken.flat()];

/**
 * The time that `percent` of the answers were faster than, placed evenly inside its bucket.
 * @param {number[]} buckets
 * @param {number} percent
 * @returns {number}
 */
export function histogramPercentile(buckets, percent) {
  const total = buckets.reduce((sum, count) => sum + (count ?? 0), 0);
  if (!total) return 0;
  const rank = (percent / 100) * total;
  let seen = 0;
  for (let index = 0; index <= BOUNDS_MS.length; index += 1) {
    const count = buckets[index] ?? 0;
    if (count && seen + count >= rank) {
      const low = index === 0 ? 0 : BOUNDS_MS[index - 1];
      if (index === BOUNDS_MS.length) return low;
      return Math.round(low + (BOUNDS_MS[index] - low) * ((rank - seen) / count));
    }
    seen += count;
  }
  return BOUNDS_MS[BOUNDS_MS.length - 1];
}

const times = buckets => ({ p50Ms: histogramPercentile(buckets, 50), p95Ms: histogramPercentile(buckets, 95), p99Ms: histogramPercentile(buckets, 99) });
const sum = buckets => buckets.reduce((total, count) => total + (count ?? 0), 0);
export const percentOf = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

/**
 * Turns the hours' hashes, each as Redis's flat [field, value, …] list, into one summary.
 * @param {(string | number)[][]} hashes
 */
export function summariseHours(hashes) {
  const routes = new Map();
  const all = [];
  const queries = [];
  let slowQueries = 0, hits = 0, misses = 0, failures = 0, errors = 0;
  for (const hash of hashes) {
    for (let at = 0; at + 1 < (hash?.length ?? 0); at += 2) {
      const field = String(hash[at]);
      const count = Number(hash[at + 1]);
      if (!Number.isSafeInteger(count) || count < 0) continue;
      const [kind, name, last] = field.split('|');
      if (kind === 'r' && last !== undefined) {
        const route = routes.get(name) ?? { buckets: [], errors: 0 };
        routes.set(name, route);
        if (last === 'e') { route.errors += count; errors += count; continue; }
        const bucket = Number(last);
        if (!(bucket >= 0 && bucket <= BOUNDS_MS.length)) continue;
        route.buckets[bucket] = (route.buckets[bucket] ?? 0) + count;
        all[bucket] = (all[bucket] ?? 0) + count;
      } else if (kind === 'q' && name === 's') slowQueries += count;
      else if (kind === 'q' && Number(name) >= 0) queries[Number(name)] = (queries[Number(name)] ?? 0) + count;
      else if (field === 'c|h') hits += count;
      else if (field === 'c|m') misses += count;
      else if (field === 'f') failures += count;
    }
  }
  const answers = sum(all);
  return {
    answers: { count: answers, errors, errorPercent: percentOf(errors, answers), ...times(all) },
    routes: [...routes].map(([route, seen]) => ({ route, count: sum(seen.buckets), errors: seen.errors, ...times(seen.buckets) })),
    failures,
    cache: { reads: hits + misses, hitPercent: percentOf(hits, hits + misses) },
    database: { count: sum(queries), slow: slowQueries, ...times(queries) },
  };
}

/**
 * Slowest first. One slow answer says little, so routes seen fewer than five times wait until nothing better is known.
 * @param {{ route: string, count: number, errors: number, p50Ms: number, p95Ms: number }[]} routes
 */
export function slowestRoutes(routes, limit = 8) {
  const known = routes.filter(route => route.count >= 5);
  return (known.length ? known : [...routes]).sort((a, b) => b.p95Ms - a.p95Ms).slice(0, limit);
}

/**
 * Decides when to send: at most one attempt at a time, and one every `everyMs`. A failed attempt is
 * dropped, since sending it twice could count it twice.
 * @param {{ pending: ReturnType<typeof createPending>, send: (command: (string | number)[]) => Promise<unknown>, everyMs?: number, now?: () => number }} options
 */
export function createSender({ pending, send, everyMs = 30_000, now = Date.now }) {
  let next = 0;
  let sending = false;
  /** @param {boolean} [early] send now even if the last time was a moment ago */
  return async function sendIfDue(early = false) {
    if (sending || (!early && now() < next) || !pending.size()) return false;
    sending = true;
    next = now() + everyMs;
    try {
      await send(addCountsCommand(pending.take(), now()));
      return true;
    } catch {
      return false;
    } finally {
      sending = false;
    }
  };
}
