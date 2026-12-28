/**
 * Lightweight per-upstream Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN).
 * Prevents cascading 15s-60s hangs when an external dependency is down.
 */
export class CircuitOpenError extends Error {
  constructor(name, retryAfterMs) {
    super(`Circuit breaker "${name}" is OPEN`);
    this.name = 'CircuitOpenError';
    this.circuit = name;
    this.retryAfterMs = retryAfterMs;
  }
}

export function createCircuitBreaker(options) {
  const name = options.name;
  const failureThreshold = options.failureThreshold ?? 4;
  const cooldownMs = options.cooldownMs ?? 30_000;
  const now = options.now ?? (() => Date.now());

  let state = 'CLOSED';
  let failures = 0;
  let openedAt = 0;
  let totalTrips = 0;
  let halfOpenProbe = false;

  function currentState(ts = now()) {
    if (state === 'OPEN' && ts - openedAt >= cooldownMs) {
      state = 'HALF_OPEN';
    }
    return state;
  }

  function canAttempt(ts = now()) {
    return currentState(ts) !== 'OPEN';
  }

  function recordSuccess() {
    state = 'CLOSED';
    failures = 0;
    halfOpenProbe = false;
  }

  function recordFailure(ts = now()) {
    if (currentState(ts) === 'HALF_OPEN') {
      state = 'OPEN';
      openedAt = ts;
      failures = failureThreshold;
      totalTrips += 1;
      halfOpenProbe = false;
      return;
    }
    failures += 1;
    if (failures >= failureThreshold) {
      state = 'OPEN';
      openedAt = ts;
      totalTrips += 1;
    }
  }

  async function execute(fn, isTripFailure = () => true) {
    const ts = now();
    if (!canAttempt(ts)) {
      throw new CircuitOpenError(name, Math.max(0, cooldownMs - (ts - openedAt)));
    }
    const probing = currentState(ts) === 'HALF_OPEN';
    if (probing) {
      if (halfOpenProbe) throw new CircuitOpenError(name, 0);
      halfOpenProbe = true;
    }
    try {
      const value = await fn();
      recordSuccess();
      return value;
    } catch (error) {
      if (isTripFailure(error)) {
        recordFailure(now());
      } else if (probing) {
        halfOpenProbe = false;
      }
      throw error;
    }
  }

  function snapshot(ts = now()) {
    return {
      name,
      state: currentState(ts),
      failures,
      totalTrips,
    };
  }

  function reset() {
    state = 'CLOSED';
    failures = 0;
    openedAt = 0;
    halfOpenProbe = false;
  }

  return { name, canAttempt, recordSuccess, recordFailure, execute, snapshot, reset };
}

const registry = globalThis.__jtCircuitBreakers ?? new Map();
if (!globalThis.__jtCircuitBreakers) {
  globalThis.__jtCircuitBreakers = registry;
}

export function getCircuitBreaker(name, options = {}) {
  const existing = registry.get(name);
  if (existing) return existing;
  const breaker = createCircuitBreaker({ name, ...options });
  registry.set(name, breaker);
  return breaker;
}

export function getAllCircuitBreakerSnapshots() {
  const out = {};
  for (const [name, breaker] of registry.entries()) {
    out[name] = breaker.snapshot();
  }
  return out;
}
