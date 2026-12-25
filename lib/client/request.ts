/** Small typed wrapper around fetch for this app's JSON APIs. Never throws. */
export type ApiIssue = { path: string; message: string };
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; issues?: ApiIssue[]; message?: string };

export type RequestOptions = {
  method?: string;
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
  headers?: HeadersInit;
  signal?: AbortSignal;
};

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

export function messageFor(result: { error: string; issues?: { path?: string; message: string }[]; message?: string }) {
  const issues = result.issues ?? [];
  if (issues.length > 0) {
    return issues.slice(0, 3)
      .map(issue => (issue.path ? `${issue.path.replace(/\./g, ' ')}: ${issue.message}` : issue.message))
      .join(' · ');
  }
  return result.message || MESSAGES[result.error] || 'Something went wrong. Please try again.';
}

export function fieldErrorsFor(result: { issues?: { path?: string; message: string }[] }) {
  const errors: Record<string, string> = {};
  for (const issue of result.issues ?? []) {
    const key = issue.path?.split(/[.[\]]/).filter(Boolean)[0];
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** Sends JSON API requests with a bounded timeout and correlation ID. */
export async function request<T = unknown>(url: string, init: RequestOptions = {}): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timeoutMs = Math.min(60_000, Math.max(1_000, init.timeoutMs ?? 15_000));
  const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  const requestId = globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const headers = new Headers(init.headers);
  headers.set('X-Request-Id', requestId);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  if (init.idempotencyKey) headers.set('Idempotency-Key', init.idempotencyKey);

  try {
    const response = await fetch(url, {
      method: init.method ?? 'GET',
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: init.signal ? AbortSignal.any([controller.signal, init.signal]) : controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const rawIssues = Array.isArray(data?.issues) ? data.issues : Array.isArray(data?.details?.issues) ? data.details.issues : [];
      return {
        ok: false,
        status: response.status,
        error: String(data?.error ?? 'REQUEST_FAILED'),
        issues: rawIssues.map((issue: { path?: unknown; message?: unknown }) => ({
          path: Array.isArray(issue.path) ? issue.path.join('.') : typeof issue.path === 'string' ? issue.path : '',
          message: typeof issue.message === 'string' ? issue.message : 'Invalid value',
        })),
        message: typeof data?.message === 'string' ? data.message : undefined,
      };
    }
    return { ok: true, data: data as T };
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return { ok: false, status: 0, error: 'API_TIMEOUT' };
    }
    return { ok: false, status: 0, error: 'NETWORK_ERROR' };
  } finally {
    clearTimeout(timeout);
  }
}
