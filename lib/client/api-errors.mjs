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
