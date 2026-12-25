/** Small typed wrapper around fetch for this app's JSON APIs. Never throws. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; issues?: { path: string; message: string }[]; message?: string };

const MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: 'Please sign in again to continue.',
  SESSION_EXPIRED: 'Your session expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to do that.',
  NOT_FOUND: 'That item no longer exists.',
  RATE_LIMITED: 'You are doing that too often. Please wait a few minutes.',
  LIMIT_REACHED: 'You have reached the limit for this list.',
  DATABASE_UNAVAILABLE: 'The database is unavailable right now. Nothing was changed.',
  CROSS_ORIGIN_REQUEST: 'This request was blocked for your security. Reload the page and try again.',
  DUPLICATE: 'That already exists.',
  NETWORK_ERROR: "Couldn't reach JIIT Toppers. Check your connection and try again.",
  API_TIMEOUT: 'The server took too long to respond. Please try again.',
};

export function messageFor(result: { error: string; issues?: { path?: string; message: string }[] }) {
  const issue = result.issues?.[0];
  if (issue) return issue.path ? `${issue.path.replace(/\./g, " ")}: ${issue.message}` : issue.message;
  return MESSAGES[result.error] ?? 'Something went wrong. Please try again.';
}

export async function request<T>(url: string, init: { method?: string; body?: unknown; timeoutMs?: number; idempotencyKey?: string } = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method: init.method ?? 'GET',
      headers: {
        'X-Request-Id': crypto.randomUUID(),
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(init.idempotencyKey ? { 'Idempotency-Key': init.idempotencyKey } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(Math.min(60_000, Math.max(1_000, init.timeoutMs ?? 15_000))),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, error: String(data?.error ?? 'REQUEST_FAILED'), issues: Array.isArray(data?.issues) ? data.issues : undefined, message: typeof data?.message === 'string' ? data.message : undefined };
    return { ok: true, data: data as T };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return { ok: false, status: 0, error: 'API_TIMEOUT' };
    }
    return { ok: false, status: 0, error: 'NETWORK_ERROR' };
  }
}
