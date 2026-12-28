import crypto from 'node:crypto';
import { isCompletedHackathon } from './hackathon-validation.mjs';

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

/** Store records for a curated list. The site ships with none: only reviewed submissions are shown. */
export function buildSeedStoreRecords(now = new Date(), items = []) {
  const stamp = now.toISOString();
  return items.filter((item) => !isCompletedHackathon(item.eventEndDate, now)).map(
    (item) => ({
      ...item,
      moderationStatus: 'APPROVED',
      sourceKind: 'CURATED',
      urlCheckStatus: 'CURATED',
      submittedByName: '',
      submittedByEmail: null,
      reviewedAt: stamp,
      rejectionReason: null,
      createdAt: stamp,
      updatedAt: stamp,
    }),
  );
}

export function purgeCompletedRecords(records, now = new Date()) {
  const active = [];
  const purgedIds = [];
  for (const record of records) {
    if (isCompletedHackathon(record.eventEndDate, now)) {
      purgedIds.push(record.id);
    } else {
      active.push(record);
    }
  }
  return {
    active,
    purgedCount: purgedIds.length,
    purgedIds,
  };
}

export function createPendingHackathonRecord(payload, meta) {
  const now = meta.now ?? new Date();
  const stamp = now.toISOString();
  const sourceKind =
    meta.sourceKind === 'SYSTEM_REQUEST' ? 'SYSTEM_REQUEST' : 'STUDENT_REQUEST';

  // SECURITY INVARIANT: Both student and automated system requests ALWAYS start as PENDING.
  return {
    id: meta.id ?? `hack-${crypto.randomBytes(6).toString('hex')}`,
    title: payload.title,
    organizer: payload.organizer,
    level: payload.level,
    mode: payload.mode,
    scope: payload.scope,
    city: payload.city,
    state: payload.state,
    venue: payload.venue,
    registrationDeadline: payload.registrationDeadline,
    eventStartDate: payload.eventStartDate,
    eventEndDate: payload.eventEndDate,
    teamMin: payload.teamMin,
    teamMax: payload.teamMax,
    prizePool: payload.prizePool,
    tracks: [...payload.tracks],
    url: payload.url,
    description: payload.description,
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: payload.notes || '',
    isCustom: false,
    moderationStatus: 'PENDING',
    sourceKind,
    urlCheckStatus: meta.urlCheckStatus || 'UNCHECKED',
    submittedByName:
      payload.submittedByName ||
      (sourceKind === 'SYSTEM_REQUEST' ? 'Automated Feed' : 'JIIT Student'),
    submittedByEmail: meta.submittedByEmail ?? null,
    reviewedAt: null,
    rejectionReason: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function applyAdminReviewAction(records, id, input) {
  const index = records.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, code: 'NOT_FOUND', error: 'Hackathon entry was not found.' };
  }

  const current = records[index];
  const stamp = (input.now ?? new Date()).toISOString();
  const candidateForDedupe = input.updates ? { ...current, ...input.updates } : current;

  if (input.action === 'APPROVE') {
    const approvedOthers = records.filter(
      (item) => item.moderationStatus === 'APPROVED' && item.id !== id,
    );
    const dup = findDuplicateHackathon(approvedOthers, candidateForDedupe, id);
    if (dup) {
      return {
        ok: false,
        code: 'DUPLICATE_HACKATHON',
        error: `Cannot approve: "${dup.title}" is already listed on the dashboard.`,
      };
    }
  }

  let nextStatus = current.moderationStatus;
  let rejectionReason = current.rejectionReason;
  let reviewedAt = current.reviewedAt;

  if (input.action === 'APPROVE') {
    nextStatus = 'APPROVED';
    rejectionReason = null;
    reviewedAt = stamp;
  } else if (input.action === 'REJECT') {
    nextStatus = 'REJECTED';
    rejectionReason = (input.rejectionReason || 'Rejected by admin during verification.').trim();
    reviewedAt = stamp;
  }

  const updates = input.updates;
  const updatedRecord = {
    ...current,
    ...(updates
      ? {
          title: updates.title,
          organizer: updates.organizer,
          level: updates.level,
          mode: updates.mode,
          scope: updates.scope,
          city: updates.city,
          state: updates.state,
          venue: updates.venue,
          registrationDeadline: updates.registrationDeadline,
          eventStartDate: updates.eventStartDate,
          eventEndDate: updates.eventEndDate,
          teamMin: updates.teamMin,
          teamMax: updates.teamMax,
          prizePool: updates.prizePool,
          tracks: [...updates.tracks],
          url: updates.url,
          description: updates.description,
          notes: updates.notes || '',
          submittedByName: updates.submittedByName || current.submittedByName,
        }
      : {}),
    urlCheckStatus: input.urlCheckStatus ?? current.urlCheckStatus,
    moderationStatus: nextStatus,
    rejectionReason,
    reviewedAt,
    updatedAt: stamp,
  };

  const nextRecords = records.map((item, idx) => (idx === index ? updatedRecord : item));
  return { ok: true, records: nextRecords, record: updatedRecord };
}

export function deleteHackathonRecord(records, id) {
  const target = records.find((item) => item.id === id);
  if (!target) {
    return { ok: false, code: 'NOT_FOUND', error: 'Hackathon entry was not found.' };
  }
  return {
    ok: true,
    records: records.filter((item) => item.id !== id),
    deleted: target,
  };
}

export function toPublicHackathonView(record) {
  return {
    id: record.id,
    title: record.title,
    organizer: record.organizer,
    level: record.level,
    mode: record.mode,
    scope: record.scope,
    city: record.city,
    state: record.state,
    venue: record.venue,
    registrationDeadline: record.registrationDeadline,
    eventStartDate: record.eventStartDate,
    eventEndDate: record.eventEndDate,
    teamMin: record.teamMin,
    teamMax: record.teamMax,
    prizePool: record.prizePool,
    tracks: [...record.tracks],
    url: record.url,
    description: record.description,
    status: record.status || 'EXPLORING',
    pinned: Boolean(record.pinned),
    teamCurrentCount: record.teamCurrentCount || 1,
    lookingForRoles: [...(record.lookingForRoles || [])],
    notes: record.notes || '',
    isCustom: false,
    moderationStatus: 'APPROVED',
    sourceKind: record.sourceKind,
    urlCheckStatus: record.urlCheckStatus,
    submittedByName:
      record.sourceKind === 'STUDENT_REQUEST' ? record.submittedByName || 'JIIT Student' : '',
  };
}
