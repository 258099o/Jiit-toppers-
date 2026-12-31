/**
 * The public health answer. It names each value it passes on, so nothing added to the checks later
 * (an address, an error message, a figure) can reach the public by accident.
 */
const KNOWN = {
  database: ['connected', 'unavailable', 'not_configured'],
  schema: ['ready', 'migration_required', 'unknown'],
  auth: ['configured_unverified', 'not_configured'],
  cache: ['connected', 'unavailable', 'memory'],
};

/** @param {{ database: string, schema?: string, auth: string, cache: string }} checks */
export function publicHealth(checks) {
  /** @type {Record<string, string>} */
  const services = {};
  for (const [name, values] of Object.entries(KNOWN)) {
    const value = checks[name];
    if (value !== undefined) services[name] = values.includes(value) ? value : 'unknown';
  }
  const ok = services.database === 'connected' && services.schema === 'ready' && services.auth === 'configured_unverified' && ['connected', 'memory'].includes(services.cache);
  return { status: ok ? 'ok' : 'degraded', services };
}
