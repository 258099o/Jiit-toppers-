/** The few read-only Google Drive calls the Study Vault makes. */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
export const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';
const API = 'https://www.googleapis.com/drive/v3';
const FIELDS = 'id,name,mimeType,size,createdTime,modifiedTime,trashed,permissionIds,capabilities(canDownload),shortcutDetails(targetId,targetMimeType)';

export const isDriveId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

export class DriveError extends Error {
  constructor(code, status = 0) { super(code); this.name = 'DriveError'; this.code = code; this.status = status; }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Google asks callers to slow down with 429, or 403 with a rate-limit reason. */
async function failure(response) {
  const body = await response.json().catch(() => null);
  const reason = body?.error?.errors?.[0]?.reason ?? body?.error?.status ?? '';
  if (response.status === 401) return new DriveError('DRIVE_UNAUTHORIZED', 401);
  if (response.status === 404) return new DriveError('DRIVE_NOT_FOUND', 404);
  if (response.status === 429 || /rateLimit|RESOURCE_EXHAUSTED/i.test(reason)) return new DriveError('DRIVE_BUSY', 429);
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) return new DriveError('DRIVE_API_DISABLED', 403);
  if (response.status === 403) return new DriveError('DRIVE_FORBIDDEN', 403);
  return new DriveError('DRIVE_UNAVAILABLE', response.status);
}

export async function driveGet(token, path, params, { fetcher = fetch, retries = 3, pause = wait } = {}) {
  const url = `${API}${path}?${new URLSearchParams(params)}`;
  for (let attempt = 0; ; attempt += 1) {
    let error;
    try {
      const response = await fetcher(url, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
      if (response.ok) return await response.json();
      error = await failure(response);
    } catch (caught) {
      error = caught instanceof DriveError ? caught : new DriveError('DRIVE_UNAVAILABLE');
    }
    const temporary = error.code === 'DRIVE_BUSY' || error.code === 'DRIVE_UNAVAILABLE';
    if (!temporary || attempt >= retries) throw error;
    await pause(400 * 2 ** attempt + Math.random() * 200);
  }
}

function toEntry(file) {
  const shortcut = file.mimeType === SHORTCUT_MIME ? file.shortcutDetails : null;
  const id = shortcut?.targetId ?? file.id;
  const mimeType = shortcut?.targetMimeType ?? file.mimeType;
  if (!isDriveId(id) || typeof file.name !== 'string' || !mimeType || mimeType === SHORTCUT_MIME) return null;
  return {
    id, mimeType,
    name: file.name.slice(0, 300),
    folder: mimeType === FOLDER_MIME,
    size: /^\d{1,15}$/.test(file.size ?? '') ? Number(file.size) : null,
    created: file.createdTime ?? null,
    modified: file.modifiedTime ?? null,
    isPublic: Array.isArray(file.permissionIds) && file.permissionIds.some(permission => permission === 'anyoneWithLink' || permission === 'anyone'),
    canDownload: file.capabilities?.canDownload !== false,
  };
}

/** One page of what a folder contains. */
export async function listFolder(token, folderId, { pageToken, foldersOnly = false, ...options } = {}) {
  if (!isDriveId(folderId)) throw new DriveError('DRIVE_NOT_FOUND', 404);
  const params = {
    q: `'${folderId}' in parents and trashed = false${foldersOnly ? ` and mimeType = '${FOLDER_MIME}'` : ''}`,
    fields: `nextPageToken,files(${FIELDS})`,
    pageSize: '1000', orderBy: 'folder,name_natural',
    supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
    ...(pageToken ? { pageToken } : {}),
  };
  const body = await driveGet(token, '/files', params, options);
  return { entries: (body.files ?? []).map(toEntry).filter(Boolean), next: body.nextPageToken ?? null };
}

/** Folders other people shared with this account. */
export async function listSharedFolders(token, options = {}) {
  const body = await driveGet(token, '/files', { q: `sharedWithMe = true and trashed = false and mimeType = '${FOLDER_MIME}'`, fields: `files(${FIELDS})`, pageSize: '200', orderBy: 'name_natural' }, options);
  return (body.files ?? []).map(toEntry).filter(Boolean);
}

export async function getEntry(token, id, options = {}) {
  if (!isDriveId(id)) throw new DriveError('DRIVE_NOT_FOUND', 404);
  const file = await driveGet(token, `/files/${id}`, { fields: FIELDS, supportsAllDrives: 'true' }, options);
  if (file.trashed) throw new DriveError('DRIVE_NOT_FOUND', 404);
  return toEntry(file);
}

export async function accountEmail(token, options = {}) {
  const body = await driveGet(token, '/about', { fields: 'user(emailAddress)' }, options);
  const email = body.user?.emailAddress;
  if (typeof email !== 'string' || !email.includes('@')) throw new DriveError('DRIVE_UNAVAILABLE');
  return email.toLowerCase();
}

/** Google Docs, Sheets and Slides have no file of their own; they are saved as PDF. */
export const isGoogleDocument = mimeType => /^application\/vnd\.google-apps\.(document|spreadsheet|presentation|drawing)$/.test(mimeType);
/** Forms, sites, maps and similar cannot be read as study material. */
export const isStudyFile = entry => !entry.folder && (isGoogleDocument(entry.mimeType) || !entry.mimeType.startsWith('application/vnd.google-apps.'));

/** The file's bytes, passing on a byte range so large PDFs can load in parts. */
export async function openFile(token, id, mimeType, { range, fetcher = fetch } = {}) {
  if (!isDriveId(id)) throw new DriveError('DRIVE_NOT_FOUND', 404);
  const google = isGoogleDocument(mimeType);
  const url = google
    ? `${API}/files/${id}/export?${new URLSearchParams({ mimeType: 'application/pdf' })}`
    : `${API}/files/${id}?${new URLSearchParams({ alt: 'media', supportsAllDrives: 'true' })}`;
  const response = await fetcher(url, { headers: { authorization: `Bearer ${token}`, ...(range && !google ? { range } : {}) }, cache: 'no-store' });
  if (!response.ok) throw await failure(response);
  return response;
}
