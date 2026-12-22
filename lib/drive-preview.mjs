/**
 * Converts a Google Drive / Docs share link into its embeddable /preview URL.
 * Returns null for anything that is not a recognised Google file link, so
 * arbitrary sites are never framed.
 */
const ID = /^[A-Za-z0-9_-]{10,200}$/;

export function toDrivePreviewUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'drive.google.com') {
    if (parts[0] === 'file' && parts[1] === 'd' && ID.test(parts[2] ?? '')) {
      return `https://drive.google.com/file/d/${parts[2]}/preview`;
    }
    const id = url.searchParams.get('id');
    if ((parts[0] === 'open' || parts[0] === 'uc') && id && ID.test(id)) {
      return `https://drive.google.com/file/d/${id}/preview`;
    }
    if (parts[0] === 'drive' && parts.includes('folders')) {
      const folderId = parts[parts.indexOf('folders') + 1];
      if (folderId && ID.test(folderId)) return `https://drive.google.com/embeddedfolderview?id=${folderId}#list`;
    }
    return null;
  }

  if (host === 'docs.google.com') {
    const kinds = ['document', 'spreadsheets', 'presentation', 'forms'];
    if (kinds.includes(parts[0]) && parts[1] === 'd' && ID.test(parts[2] ?? '')) {
      return `https://docs.google.com/${parts[0]}/d/${parts[2]}/preview`;
    }
  }
  return null;
}
