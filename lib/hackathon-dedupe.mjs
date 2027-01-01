/** Shared, browser-safe matching. Keep Node crypto and moderation writes out of this module. */
export function normalizeHackathonKeyPart(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Stable advisory-lock keys shared by every submission that could deduplicate. */
export function hackathonRequestLockKeys(payload) {
  const keys = [`title:${normalizeHackathonKeyPart(payload.title)}`];
  const urlIdentity = normalizeEventUrlIdentity(payload.url);
  if (urlIdentity) keys.push(`url:${urlIdentity}`);
  return [...new Set(keys)].sort();
}

export function normalizeEventUrlIdentity(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = parsed.pathname.replace(/\/+$/, '');
    // Ignore generic portal root URLs like https://devfolio.co/ or https://unstop.com/
    if (!pathname || pathname === '/') return null;
    return `${host}${pathname.toLowerCase()}`;
  } catch {
    return null;
  }
}

export function isDuplicateHackathon(existing, candidate, ignoreId) {
  if (ignoreId && existing.id === ignoreId) return false;

  const titleA = normalizeHackathonKeyPart(existing.title);
  const titleB = normalizeHackathonKeyPart(candidate.title);
  const orgA = normalizeHackathonKeyPart(existing.organizer);
  const orgB = normalizeHackathonKeyPart(candidate.organizer);

  if (titleA && titleA === titleB) {
    if (existing.eventStartDate === candidate.eventStartDate) return true;
    if (orgA && orgA === orgB) return true;
  }

  const urlA = normalizeEventUrlIdentity(existing.url);
  const urlB = normalizeEventUrlIdentity(candidate.url);
  if (urlA && urlB && urlA === urlB) return true;

  return false;
}

export function findDuplicateHackathon(records, candidate, ignoreId) {
  for (const existing of records) {
    if (existing.moderationStatus === 'REJECTED') continue;
    if (isDuplicateHackathon(existing, candidate, ignoreId)) {
      return existing;
    }
  }
  return null;
}

export function dedupeHackathons(items) {
  const unique = [];
  for (const item of items) {
    if (!unique.some((seen) => seen.id === item.id || isDuplicateHackathon(seen, item))) {
      unique.push(item);
    }
  }
  return unique;
}
