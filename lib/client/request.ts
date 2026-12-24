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
};

export function messageFor(result: { error: string; issues?: { path?: string; message: string }[] }) {
  const issue = result.issues?.[0];
  if (issue) return issue.path ? `${issue.path.replace(/\./g, " ")}: ${issue.message}` : issue.message;
  return MESSAGES[result.error] ?? 'Something went wrong. Please try again.';
}

export async function request<T>(url: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, error: String(data?.error ?? 'REQUEST_FAILED'), issues: Array.isArray(data?.issues) ? data.issues : undefined, message: typeof data?.message === 'string' ? data.message : undefined };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: 'NETWORK_ERROR' };
  }
}
