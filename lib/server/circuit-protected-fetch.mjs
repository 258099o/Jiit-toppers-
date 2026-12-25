/** Wraps a fetch implementation with circuit-breaker and Upstash REST response validation. */
export function createCircuitProtectedFetch(breaker, fetchImpl = fetch) {
  return async function circuitProtectedFetch(input, init) {
    return breaker.execute(async () => {
      const response = await fetchImpl(input, init);
      if (!response.ok) throw new Error('Redis request failed');

      let payload;
      try {
        payload = await response.clone().json();
      } catch {
        throw new Error('Redis returned an invalid response');
      }

      if (payload === null || typeof payload !== 'object') {
        throw new Error('Redis returned an invalid response');
      }
      if (!Array.isArray(payload) && payload.error) {
        throw new Error('Redis command failed');
      }
      if (Array.isArray(payload) && payload.some(item => item?.error)) {
        throw new Error('Redis pipeline command failed');
      }
      return response;
    });
  };
}
