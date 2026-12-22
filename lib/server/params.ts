import 'server-only';

/** Route ids are cuids; reject anything else before touching the database. */
export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9]{8,40}$/i.test(value);
}

export function clampPage(value: string | null | undefined, max = 500) {
  const page = Number.parseInt(value ?? '1', 10);
  return Number.isFinite(page) && page >= 1 ? Math.min(page, max) : 1;
}
