/** Small process-local circuit breaker for optional remote dependencies. */
export class CircuitOpenError extends Error {
  constructor() {
    super('Circuit breaker is open');
    this.name = 'CircuitOpenError';
  }
}

export function createCircuitBreaker({
  failureThreshold = 5,
  resetTimeoutMs = 10_000,
  now = Date.now,
} = {}) {
  let failures = 0;
  let openedAt = 0;
  let halfOpenProbe = false;

  return {
    getState() {
      if (openedAt === 0) return 'closed';
      if (now() - openedAt >= resetTimeoutMs) return 'half-open';
      return 'open';
    },
    async execute(operation) {
      const state = this.getState();
      if (state === 'open') throw new CircuitOpenError();
      if (state === 'half-open') {
        if (halfOpenProbe) throw new CircuitOpenError();
        halfOpenProbe = true;
      }

      try {
        const result = await operation();
        failures = 0;
        openedAt = 0;
        halfOpenProbe = false;
        return result;
      } catch (error) {
        failures += 1;
        halfOpenProbe = false;
        if (state === 'half-open' || failures >= failureThreshold) {
          openedAt = now() || 1;
        }
        throw error;
      }
    },
    reset() {
      failures = 0;
      openedAt = 0;
      halfOpenProbe = false;
    },
  };
}
