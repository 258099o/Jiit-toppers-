/** Only invalid_grant means a student needs to authorize again. */
export async function readGoogleToken(response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status === 400 && body?.error === 'invalid_grant') return null;
    throw new Error('CLASSROOM_TOKEN_REQUEST_FAILED');
  }
  const body = await response.json();
  if (typeof body?.access_token !== 'string' || !body.access_token || !Number.isFinite(body.expires_in) || body.expires_in <= 0 ||
    (body.refresh_token !== undefined && typeof body.refresh_token !== 'string')) {
    throw new Error('CLASSROOM_TOKEN_REQUEST_FAILED');
  }
  return body;
}

/** Optional permissions are explicitly allowed; never treat an outage as empty data. */
export async function readClassroomResponse(response, optionalStatuses = []) {
  if (response.status === 401) throw new Error('UNAUTHORIZED');
  if (optionalStatuses.includes(response.status)) return null;
  if (!response.ok) throw new Error('CLASSROOM_UPSTREAM_FAILED');
  return response.json();
}
