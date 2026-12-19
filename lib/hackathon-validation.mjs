const LEVELS = new Set(['NATIONAL', 'COLLEGE', 'REGIONAL', 'CORPORATE']);
const MODES = new Set(['OFFLINE', 'ONLINE', 'HYBRID']);
const SCOPES = new Set(['NEAR_COLLEGE', 'OTHER_CITY', 'ONLINE_NATIONAL']);

const ALLOWED_SUBMISSION_KEYS = new Set([
  'title',
  'organizer',
  'level',
  'mode',
  'scope',
  'city',
  'state',
  'venue',
  'registrationDeadline',
  'eventStartDate',
  'eventEndDate',
  'teamMin',
  'teamMax',
  'prizePool',
  'tracks',
  'url',
  'description',
  'notes',
  'submittedByName',
]);

const BLOCKED_EXACT_HOSTS = new Set([
  'localhost',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'dummy.com',
  'placeholder.com',
  'mysite.com',
  'website.com',
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'is.gd',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.test',
  '.invalid',
  '.example',
  '.arpa',
  '.home',
  '.lan',
];

export function getTodayIsoDate(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  const check = new Date(y, m - 1, d);
  return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d;
}

export function isCompletedHackathon(eventEndDate, now = new Date()) {
  if (!isValidIsoDate(eventEndDate)) return false;
  return eventEndDate < getTodayIsoDate(now);
}

export function hasControlChars(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code < 32 && code !== 10 && code !== 13) || code === 127) return true;
  }
  return false;
}

function isIpLiteral(hostname) {
  const clean = hostname.replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
  if (clean.includes(':')) return true;
  return false;
}

export function validateOfficialHackathonUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return { ok: false, code: 'INVALID_URL', error: 'Official hackathon URL is required.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512 || /\s/.test(trimmed) || hasControlChars(trimmed)) {
    return { ok: false, code: 'INVALID_URL', error: 'Provide a clean HTTPS URL without spaces.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'INVALID_URL', error: 'Official URL is not a valid web address.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      code: 'HTTPS_REQUIRED',
      error: 'Official URL must start with https:// (insecure or script URLs are blocked).',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'Official URL cannot contain embedded credentials.',
    };
  }

  if (parsed.port) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'Official URL must use standard HTTPS port without custom port numbers.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || !host.includes('.') || isIpLiteral(host)) {
    return {
      ok: false,
      code: 'INVALID_URL_HOST',
      error: 'Official URL must point to a real public domain name (not localhost or an IP).',
    };
  }

  if (
    BLOCKED_EXACT_HOSTS.has(host) ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return {
      ok: false,
      code: 'FAKE_OR_SHORTENER_URL',
      error: 'Placeholder, test, or shortened URLs are not allowed. Use the official portal link.',
    };
  }

  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld) || labels.some((label) => !/^[a-z0-9-]{1,63}$/.test(label))) {
    return {
      ok: false,
      code: 'INVALID_URL_HOST',
      error: 'Official URL domain format is invalid.',
    };
  }

  return { ok: true, url: parsed.toString(), hostname: host };
}

function readCleanText(value, fieldLabel, minLen, maxLen) {
  if (typeof value !== 'string') {
    return { ok: false, error: `${fieldLabel} is required.` };
  }
  const trimmed = value.trim();
  if (hasControlChars(trimmed)) {
    return { ok: false, error: `${fieldLabel} contains invalid characters.` };
  }
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${fieldLabel} must be between ${minLen} and ${maxLen} characters.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validateHackathonSubmission(payload, now = new Date(), options = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, code: 'INVALID_PAYLOAD', error: 'Submission must be a JSON object.' };
  }

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_SUBMISSION_KEYS.has(key)) {
      return {
        ok: false,
        code: 'DISALLOWED_FIELD',
        error: `Unexpected field "${key}" is not allowed in submission.`,
      };
    }
  }

  const title = readCleanText(payload.title, 'Title', 3, 120);
  if (!title.ok) return { ok: false, code: 'INVALID_TITLE', error: title.error };

  const organizer = readCleanText(payload.organizer, 'Organizer', 2, 120);
  if (!organizer.ok) return { ok: false, code: 'INVALID_ORGANIZER', error: organizer.error };

  if (!LEVELS.has(payload.level)) {
    return { ok: false, code: 'INVALID_LEVEL', error: 'Select a valid hackathon level.' };
  }
  if (!MODES.has(payload.mode)) {
    return { ok: false, code: 'INVALID_MODE', error: 'Select a valid hackathon mode.' };
  }
  if (!SCOPES.has(payload.scope)) {
    return { ok: false, code: 'INVALID_SCOPE', error: 'Select a valid location category.' };
  }

  const city = readCleanText(payload.city, 'City', 2, 80);
  if (!city.ok) return { ok: false, code: 'INVALID_CITY', error: city.error };

  const state = readCleanText(payload.state, 'State', 2, 80);
  if (!state.ok) return { ok: false, code: 'INVALID_STATE', error: state.error };

  const venue = readCleanText(payload.venue, 'Venue', 2, 160);
  if (!venue.ok) return { ok: false, code: 'INVALID_VENUE', error: venue.error };

  if (
    !isValidIsoDate(payload.registrationDeadline) ||
    !isValidIsoDate(payload.eventStartDate) ||
    !isValidIsoDate(payload.eventEndDate)
  ) {
    return {
      ok: false,
      code: 'INVALID_DATES',
      error: 'Registration deadline, start date, and end date must be valid YYYY-MM-DD dates.',
    };
  }

  if (payload.eventEndDate < payload.eventStartDate) {
    return {
      ok: false,
      code: 'INVALID_DATE_RANGE',
      error: 'Event end date cannot be earlier than event start date.',
    };
  }

  if (payload.registrationDeadline > payload.eventEndDate) {
    return {
      ok: false,
      code: 'INVALID_DEADLINE',
      error: 'Registration deadline cannot be after the event ends.',
    };
  }

  if (!options.allowCompleted && isCompletedHackathon(payload.eventEndDate, now)) {
    return {
      ok: false,
      code: 'EVENT_ALREADY_COMPLETED',
      error: 'Cannot submit a hackathon that has already ended.',
    };
  }

  const teamMin = Number(payload.teamMin);
  const teamMax = Number(payload.teamMax);
  if (
    !Number.isInteger(teamMin) ||
    !Number.isInteger(teamMax) ||
    teamMin < 1 ||
    teamMin > 10 ||
    teamMax < teamMin ||
    teamMax > 10
  ) {
    return {
      ok: false,
      code: 'INVALID_TEAM_SIZE',
      error: 'Team size must be whole numbers between 1 and 10 (min <= max).',
    };
  }

  const prizePool = readCleanText(payload.prizePool, 'Prize pool', 2, 120);
  if (!prizePool.ok) return { ok: false, code: 'INVALID_PRIZE', error: prizePool.error };

  if (!Array.isArray(payload.tracks) || payload.tracks.length < 1 || payload.tracks.length > 8) {
    return {
      ok: false,
      code: 'INVALID_TRACKS',
      error: 'Provide between 1 and 8 tracks.',
    };
  }
  const cleanTracks = [];
  for (const rawTrack of payload.tracks) {
    const t = readCleanText(rawTrack, 'Track', 2, 40);
    if (!t.ok) return { ok: false, code: 'INVALID_TRACKS', error: t.error };
    cleanTracks.push(t.value);
  }

  const urlResult = validateOfficialHackathonUrl(payload.url);
  if (!urlResult.ok) return urlResult;

  const description = readCleanText(payload.description, 'Description', 20, 1000);
  if (!description.ok) {
    return { ok: false, code: 'INVALID_DESCRIPTION', error: description.error };
  }

  let notes = '';
  if (payload.notes !== undefined && payload.notes !== '') {
    const cleanNotes = readCleanText(payload.notes, 'Notes', 0, 400);
    if (!cleanNotes.ok) return { ok: false, code: 'INVALID_NOTES', error: cleanNotes.error };
    notes = cleanNotes.value;
  }

  let submittedByName = '';
  if (payload.submittedByName !== undefined && payload.submittedByName !== '') {
    const cleanName = readCleanText(payload.submittedByName, 'Your name', 2, 80);
    if (!cleanName.ok) return { ok: false, code: 'INVALID_SUBMITTER', error: cleanName.error };
    submittedByName = cleanName.value;
  }

  return {
    ok: true,
    data: {
      title: title.value,
      organizer: organizer.value,
      level: payload.level,
      mode: payload.mode,
      scope: payload.scope,
      city: city.value,
      state: state.value,
      venue: venue.value,
      registrationDeadline: payload.registrationDeadline,
      eventStartDate: payload.eventStartDate,
      eventEndDate: payload.eventEndDate,
      teamMin,
      teamMax,
      prizePool: prizePool.value,
      tracks: cleanTracks,
      url: urlResult.url,
      description: description.value,
      notes,
      submittedByName,
    },
  };
}
