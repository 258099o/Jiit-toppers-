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

export const SEED_HACKATHONS = [
  {
    id: 'sih-national',
    title: 'Smart India Hackathon (SIH)',
    organizer: 'Ministry of Education & AICTE',
    level: 'NATIONAL',
    mode: 'HYBRID',
    scope: 'ONLINE_NATIONAL',
    city: 'Pan-India (Nodal Centres)',
    state: 'India',
    venue: 'JIIT Internal Selection -> National Nodal Centre',
    registrationDeadline: '2026-12-28',
    eventStartDate: '2027-01-18',
    eventEndDate: '2027-01-20',
    teamMin: 6,
    teamMax: 6,
    prizePool: 'INR 1,00,000 per Problem Statement',
    tracks: ['Smart Automation', 'AI/ML', 'Healthcare', 'FinTech', 'Hardware & IoT'],
    url: 'https://www.sih.gov.in/',
    description:
      'India’s flagship national hackathon. Teams qualify via JIIT’s internal campus round before national shortlisting. Update dates with your JIIT SPOC announcement.',
    status: 'SHORTLISTED',
    pinned: true,
    teamCurrentCount: 4,
    lookingForRoles: ['Backend / API', 'UI/UX & PPT'],
    notes: 'Check JIIT internal round notice; 6-member team required.',
    isCustom: false,
  },
  {
    id: 'hackjiit-sec62',
    title: 'HackJIIT Campus Edition',
    organizer: 'JIIT Tech & Coding Hubs (Sec 62)',
    level: 'COLLEGE',
    mode: 'OFFLINE',
    scope: 'NEAR_COLLEGE',
    city: 'Noida',
    state: 'Uttar Pradesh',
    venue: 'JIIT Sector 62 Campus, ABB-III & LT',
    registrationDeadline: '2026-12-24',
    eventStartDate: '2027-01-10',
    eventEndDate: '2027-01-11',
    teamMin: 2,
    teamMax: 4,
    prizePool: 'INR 50,000 + Goodies & Mentorship',
    tracks: ['Campus Utilities', 'AI Agents', 'Web3', 'Open Innovation'],
    url: 'https://devfolio.co/',
    description:
      '24-hour overnight campus hackathon at JIIT Sector 62. Great for first- and second-year teams building practical student tools.',
    status: 'FORMING_TEAM',
    pinned: true,
    teamCurrentCount: 2,
    lookingForRoles: ['Frontend (Next.js)', 'ML / Python'],
    notes: 'Walking distance from hostel; carry college ID.',
    isCustom: false,
  },
  {
    id: 'jiit-128-buildathon',
    title: 'Sector 128 Innovation Sprint',
    organizer: 'JIIT Sector 128 Student Chapters',
    level: 'COLLEGE',
    mode: 'OFFLINE',
    scope: 'NEAR_COLLEGE',
    city: 'Noida',
    state: 'Uttar Pradesh',
    venue: 'JIIT Sector 128 Campus',
    registrationDeadline: '2027-01-05',
    eventStartDate: '2027-01-24',
    eventEndDate: '2027-01-25',
    teamMin: 2,
    teamMax: 4,
    prizePool: 'INR 35,000 + Internship Interviews',
    tracks: ['EdTech', 'Sustainability', 'Embedded / IoT'],
    url: 'https://unstop.com/',
    description:
      'Daytime + rapid-prototype sprint hosted at Sector 128. Shuttle-accessible from Sector 62.',
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: ['Hardware / Arduino', 'Full-Stack'],
    notes: 'Check Sec 62 -> 128 morning shuttle timing.',
    isCustom: false,
  },
  {
    id: 'delhi-ncr-hack',
    title: 'Delhi NCR Civic & AI Hack',
    organizer: 'IIIT-Delhi / NCR Tech Collective',
    level: 'REGIONAL',
    mode: 'OFFLINE',
    scope: 'NEAR_COLLEGE',
    city: 'New Delhi',
    state: 'Delhi',
    venue: 'Okhla Phase III, New Delhi (Metro Accessible)',
    registrationDeadline: '2027-01-03',
    eventStartDate: '2027-01-16',
    eventEndDate: '2027-01-17',
    teamMin: 2,
    teamMax: 4,
    prizePool: 'INR 1,50,000',
    tracks: ['CivicTech', 'GenAI', 'Cybersecurity'],
    url: 'https://devfolio.co/',
    description:
      'Inter-college NCR hackathon easily reachable via Blue + Magenta Metro lines from Noida Electronic City.',
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: '45-60 mins from Noida Sec 62 via metro.',
    isCustom: false,
  },
  {
    id: 'flipkart-grid',
    title: 'Flipkart GRiD Engineering Challenge',
    organizer: 'Flipkart',
    level: 'CORPORATE',
    mode: 'ONLINE',
    scope: 'ONLINE_NATIONAL',
    city: 'Online (Finale in Bengaluru)',
    state: 'Karnataka',
    venue: 'Unstop Online Rounds -> Bengaluru Finale',
    registrationDeadline: '2027-01-15',
    eventStartDate: '2027-02-01',
    eventEndDate: '2027-02-15',
    teamMin: 1,
    teamMax: 3,
    prizePool: 'INR 1,50,000 + PPIs / Internships',
    tracks: ['Software Development', 'Information Security', 'Robotics'],
    url: 'https://unstop.com/',
    description:
      'National corporate engineering hackathon offering Pre-Placement Interviews (PPIs) and summer internships for B.Tech students.',
    status: 'SHORTLISTED',
    pinned: false,
    teamCurrentCount: 2,
    lookingForRoles: ['DSA / System Design'],
    notes: 'High priority for 2nd/3rd year placement prep.',
    isCustom: false,
  },
  {
    id: 'iitb-techfest-hack',
    title: 'IIT Bombay Techfest National Hack',
    organizer: 'IIT Bombay Techfest',
    level: 'NATIONAL',
    mode: 'OFFLINE',
    scope: 'OTHER_CITY',
    city: 'Mumbai',
    state: 'Maharashtra',
    venue: 'IIT Bombay Campus, Powai, Mumbai',
    registrationDeadline: '2026-12-22',
    eventStartDate: '2027-01-29',
    eventEndDate: '2027-01-31',
    teamMin: 2,
    teamMax: 4,
    prizePool: 'INR 2,50,000',
    tracks: ['FinTech', 'Autonomous Systems', 'GenAI'],
    url: 'https://techfest.org/',
    description:
      'National outstation hackathon in Mumbai with travel reimbursement options for shortlisted finalist teams.',
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: ['Backend', 'Pitching'],
    notes: 'Outstation travel required if shortlisted.',
    isCustom: false,
  },
  {
    id: 'bengaluru-ai-build',
    title: 'Bengaluru Open AI Buildathon',
    organizer: 'BLR Developer Guild',
    level: 'NATIONAL',
    mode: 'HYBRID',
    scope: 'OTHER_CITY',
    city: 'Bengaluru',
    state: 'Karnataka',
    venue: 'Koramangala Startup Hub, Bengaluru',
    registrationDeadline: '2027-01-12',
    eventStartDate: '2027-02-06',
    eventEndDate: '2027-02-07',
    teamMin: 1,
    teamMax: 4,
    prizePool: 'INR 2,00,000 + Cloud Credits',
    tracks: ['LLM Tooling', 'Developer Tools', 'Voice AI'],
    url: 'https://devfolio.co/',
    description:
      'Online qualifier followed by in-person demo day in Bengaluru. Ideal if you want exposure outside Delhi-NCR.',
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: 'Check travel grant availability before locking.',
    isCustom: false,
  },
  {
    id: 'jaipur-hack-fest',
    title: 'Pink City Hack & Startup Weekend',
    organizer: 'Jaipur Innovation Hub',
    level: 'REGIONAL',
    mode: 'OFFLINE',
    scope: 'OTHER_CITY',
    city: 'Jaipur',
    state: 'Rajasthan',
    venue: 'MNIT / Sitapura Convention Hall, Jaipur',
    registrationDeadline: '2027-01-20',
    eventStartDate: '2027-02-13',
    eventEndDate: '2027-02-14',
    teamMin: 2,
    teamMax: 4,
    prizePool: 'INR 75,000',
    tracks: ['Tourism Tech', 'AgriTech', 'FinTech'],
    url: 'https://unstop.com/',
    description:
      'Weekend inter-state hackathon in Jaipur—easy overnight train/bus trip from Delhi NCR.',
    status: 'EXPLORING',
    pinned: false,
    teamCurrentCount: 1,
    lookingForRoles: [],
    notes: 'Weekend trip (~5h from Noida).',
    isCustom: false,
  },
];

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
