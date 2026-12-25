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
  const issues = result.issues ?? [];
  if (issues.length > 0) {
    return issues
      .slice(0, 3)
      .map(issue => (issue.path ? `${issue.path.replace(/\./g, ' ')}: ${issue.message}` : issue.message))
      .join(' · ');
  }
  return MESSAGES[result.error] ?? 'Something went wrong. Please try again.';
}


/** Maps backend validation `issues` into a `{ [fieldName]: message }` map for inline field binding. */
export function fieldErrorsFor(result: { issues?: { path?: string; message: string }[] }): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of result.issues ?? []) {
    const key = issue.path?.split('.')[0]?.trim();
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export async function request<T>(
  url: string,
  init: { method?: string; body?: unknown; timeoutMs?: number; idempotencyKey?: string } = {},
): Promise<ApiResult<T>> {
  try {
    const headers: Record<string, string> = {};
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey;

    const response = await fetch(url, {
      method: init.method ?? 'GET',
      headers: Object.keys(headers).length ? headers : undefined,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: String(data?.error ?? 'REQUEST_FAILED'),
        issues: Array.isArray(data?.issues) ? data.issues : undefined,
        message: typeof data?.message === 'string' ? data.message : undefined,
      };
    }
    return { ok: true, data: data as T };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return { ok: false, status: 0, error: 'API_TIMEOUT' };
    }
    return { ok: false, status: 0, error: 'NETWORK_ERROR' };
  }
}
