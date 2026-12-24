export const DEFAULT_LOCATION_PREFS = {
  campus: 'Sector 62',
  preferredCity: 'Noida',
};

export const DEFAULT_HACKATHON_FILTERS = {
  tab: 'ALL',
  query: '',
  level: 'ALL',
  mode: 'ALL',
  status: 'ALL',
  cityFilter: '',
  onlyOpenDeadlines: false,
};

export const NCR_CITIES = new Set([
  'noida',
  'greater noida',
  'new delhi',
  'delhi',
  'gurugram',
  'gurgaon',
  'faridabad',
  'ghaziabad',
]);

const CITY_ALIASES = new Map([
  ['bangalore', 'bengaluru'],
  ['bengaluru', 'bengaluru'],
  ['gurgaon', 'gurugram'],
  ['gurugram', 'gurugram'],
  ['bombay', 'mumbai'],
  ['mumbai', 'mumbai'],
  ['delhi', 'new delhi'],
  ['new delhi', 'new delhi'],
]);

/**
 * Ids of sample hackathons that earlier versions wrote into the store as
 * "curated". They were not real announcements, so they are hidden everywhere.
 */
export const LEGACY_SAMPLE_HACKATHON_IDS = ["sih-national","hackjiit-sec62","jiit-128-buildathon","delhi-ncr-hack","flipkart-grid","iitb-techfest-hack","bengaluru-ai-build","jaipur-hack-fest"];

export function normalizeCity(value) {
  const cleaned = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return CITY_ALIASES.get(cleaned) ?? cleaned;
}

export function isNearCollege(item) {
  if (item.scope === 'NEAR_COLLEGE' || item.level === 'COLLEGE') return true;
  return NCR_CITIES.has(normalizeCity(item.city));
}

export function isNationalCategory(item) {
  return item.level === 'NATIONAL' || item.scope === 'ONLINE_NATIONAL';
}

export function matchesPreferredCity(item, preferredCity) {
  const pref = normalizeCity(preferredCity);
  if (!pref) return false;
  const itemCity = normalizeCity(item.city);
  const itemState = normalizeCity(item.state);
  return itemCity === pref || itemCity.includes(pref) || itemState === pref;
}

export function matchesCityQuery(item, cityQuery) {
  const q = normalizeCity(cityQuery);
  if (!q) return true;
  if (q === 'ncr' || q === 'delhi ncr') {
    return isNearCollege(item);
  }
  const fields = [item.city, item.state, item.venue].map((f) => normalizeCity(f));
  return fields.some((field) => field === q || field.includes(q));
}

export function isOtherCity(item, preferredCity) {
  if (item.mode === 'ONLINE' && item.scope === 'ONLINE_NATIONAL') return false;
  return item.scope === 'OTHER_CITY' && !matchesPreferredCity(item, preferredCity);
}

export function daysUntilDate(isoDate, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
    return null;
  }
  const target = new Date(y, m - 1, d, 23, 59, 59);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - todayStart.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function matchesNonTabFilters(item, filters, now) {
  const q = String(filters.query || '').trim().toLowerCase();

  if (filters.level && filters.level !== 'ALL' && item.level !== filters.level) return false;
  if (filters.mode && filters.mode !== 'ALL' && item.mode !== filters.mode) return false;
  if (filters.status && filters.status !== 'ALL' && item.status !== filters.status) return false;

  if (filters.cityFilter && !matchesCityQuery(item, filters.cityFilter)) {
    return false;
  }

  if (filters.onlyOpenDeadlines) {
    const days = daysUntilDate(item.registrationDeadline, now);
    if (days !== null && days < 0) return false;
  }

  if (q) {
    const haystack = [
      item.title,
      item.organizer,
      item.city,
      item.state,
      item.venue,
      item.description,
      item.level,
      item.mode,
      (item.tracks || []).join(' '),
      (item.lookingForRoles || []).join(' '),
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

function matchesTab(item, tab, prefs) {
  if (tab === 'NEAR_COLLEGE') return isNearCollege(item);
  if (tab === 'MY_CITY') return matchesPreferredCity(item, prefs.preferredCity);
  if (tab === 'OTHER_CITIES') return isOtherCity(item, prefs.preferredCity);
  if (tab === 'ONLINE_NATIONAL') return isNationalCategory(item);
  if (tab === 'SHORTLISTED') return item.pinned || item.status !== 'EXPLORING';
  return true;
}

export function filterHackathons(items, filters, prefs, now = new Date()) {
  return items.filter(
    (item) => matchesTab(item, filters.tab, prefs) && matchesNonTabFilters(item, filters, now),
  );
}

export function getTabCounts(items, filters, prefs, now = new Date()) {
  const baseMatched = items.filter((item) => matchesNonTabFilters(item, filters, now));
  return {
    ALL: baseMatched.length,
    NEAR_COLLEGE: baseMatched.filter((item) => matchesTab(item, 'NEAR_COLLEGE', prefs)).length,
    MY_CITY: baseMatched.filter((item) => matchesTab(item, 'MY_CITY', prefs)).length,
    OTHER_CITIES: baseMatched.filter((item) => matchesTab(item, 'OTHER_CITIES', prefs)).length,
    ONLINE_NATIONAL: baseMatched.filter((item) => matchesTab(item, 'ONLINE_NATIONAL', prefs)).length,
    SHORTLISTED: baseMatched.filter((item) => matchesTab(item, 'SHORTLISTED', prefs)).length,
  };
}

export function sortHackathons(items) {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.registrationDeadline.localeCompare(b.registrationDeadline);
  });
}

export function buildTeamInviteText(item, campus) {
  const roles =
    item.lookingForRoles.length > 0
      ? item.lookingForRoles.join(', ')
      : 'Frontend / Backend / Design';
  return [
    `Hey! Forming a team for ${item.title} (${item.city}, ${item.mode}).`,
    `Campus: JIIT ${campus}`,
    `Current team: ${item.teamCurrentCount}/${item.teamMax} members`,
    `Looking for: ${roles}`,
    `Registration deadline: ${item.registrationDeadline}`,
    item.url ? `Link: ${item.url}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
