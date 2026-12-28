/** Normalize common API validation payloads into a single field-error shape. */
export function normalizeApiIssues(data) {
  const direct = Array.isArray(data?.issues)
    ? data.issues
    : Array.isArray(data?.details?.issues)
      ? data.details.issues
      : null;

  if (direct) {
    return direct.slice(0, 30).map(issue => ({
      path: Array.isArray(issue?.path)
        ? issue.path.join('.')
        : typeof issue?.path === 'string'
          ? issue.path
          : '',
      message: typeof issue?.message === 'string' ? issue.message : 'Invalid value',
    }));
  }

  const details = data?.details;
  const fieldErrors = details?.fieldErrors;
  const normalized = [];

  if (fieldErrors && typeof fieldErrors === 'object' && !Array.isArray(fieldErrors)) {
    for (const [path, messages] of Object.entries(fieldErrors)) {
      const list = Array.isArray(messages) ? messages : [messages];
      for (const message of list) {
        if (typeof message === 'string' && message.trim()) {
          normalized.push({ path, message });
          if (normalized.length >= 30) return normalized;
        }
      }
    }
  }

  if (Array.isArray(details?.formErrors)) {
    for (const message of details.formErrors) {
      if (typeof message === 'string' && message.trim()) {
        normalized.push({ path: '', message });
        if (normalized.length >= 30) break;
      }
    }
  }

  return normalized;
}

/** What to tell someone who hit a limit, or null for any other reply. */
export function rateLimitText(data) {
  if (data?.error !== 'RATE_LIMITED') return null;
  return typeof data.message === 'string' && data.message ? data.message : 'Too many requests. Please try again in a minute.';
}

/** The message for a failed response whose body has not been read: the limit when one was hit, otherwise `fallback`. */
export async function failureText(response, fallback) {
  return (response?.status === 429 && rateLimitText(await response.json().catch(() => null))) || fallback;
}
