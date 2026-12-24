import { NCR_CITIES, normalizeCity } from './hackathons.mjs';

const KNOWN_LOCATIONS = [
  ['greater noida', 'Greater Noida', 'Uttar Pradesh'],
  ['noida', 'Noida', 'Uttar Pradesh'],
  ['new delhi', 'New Delhi', 'Delhi'],
  ['delhi', 'New Delhi', 'Delhi'],
  ['gurugram', 'Gurugram', 'Haryana'],
  ['gurgaon', 'Gurugram', 'Haryana'],
  ['faridabad', 'Faridabad', 'Haryana'],
  ['ghaziabad', 'Ghaziabad', 'Uttar Pradesh'],
  ['jiit', 'Noida', 'Uttar Pradesh'],
  ['sector 62', 'Noida', 'Uttar Pradesh'],
  ['sector 128', 'Noida', 'Uttar Pradesh'],
  ['bengaluru', 'Bengaluru', 'Karnataka'],
  ['bangalore', 'Bengaluru', 'Karnataka'],
  ['mumbai', 'Mumbai', 'Maharashtra'],
  ['navi mumbai', 'Navi Mumbai', 'Maharashtra'],
  ['pune', 'Pune', 'Maharashtra'],
  ['jaipur', 'Jaipur', 'Rajasthan'],
  ['hyderabad', 'Hyderabad', 'Telangana'],
  ['chennai', 'Chennai', 'Tamil Nadu'],
  ['coimbatore', 'Coimbatore', 'Tamil Nadu'],
  ['kolkata', 'Kolkata', 'West Bengal'],
  ['bhopal', 'Bhopal', 'Madhya Pradesh'],
  ['ujjain', 'Ujjain', 'Madhya Pradesh'],
  ['patiala', 'Patiala', 'Punjab'],
  ['rajpura', 'Rajpura', 'Punjab'],
  ['chandigarh', 'Chandigarh', 'Chandigarh'],
  ['hamirpur', 'Hamirpur', 'Himachal Pradesh'],
  ['goa', 'Goa', 'Goa'],
  ['ahmedabad', 'Ahmedabad', 'Gujarat'],
  ['indore', 'Indore', 'Madhya Pradesh'],
  ['lucknow', 'Lucknow', 'Uttar Pradesh'],
  ['kanpur', 'Kanpur', 'Uttar Pradesh'],
  ['roorkee', 'Roorkee', 'Uttarakhand'],
  ['kharagpur', 'Kharagpur', 'West Bengal'],
  ['pilani', 'Pilani', 'Rajasthan'],
  ['vellore', 'Vellore', 'Tamil Nadu'],
];

const JIIT_KEYWORDS = /\b(jiit|jaypee|hackjiit|jodc|osdc|sector\s*62|sector\s*128|knuth)\b/i;

const CORPORATE_ORGANIZER_KEYWORDS =
  /\b(pvt\.?\s*ltd|inc\.?|corp\.?|technologies|labs|algorithms|amazon|flipkart|google|microsoft|adobe|walmart|intuit|razorpay|phonepe|atlassian|j\.?\s*p\.?\s*morgan|goldman|uber|paypal|cisco|ibm|oracle|zetheta|tcs|infosys)\b/i;

const CORPORATE_EVENT_KEYWORDS =
  /\b(flipkart\s*grid|google\s*solution|microsoft\s*imagine|pre-placement|ppi\b|ppo\b|get\s*hired|stipend)\b/i;

const NATIONAL_KEYWORDS =
  /\b(national|pan[-\s]*india|all[-\s]*india|sih|smart\s*india\s*hackathon|international|mega[-\s]*hackathon|iit\b|nit\b|iiit\b|bits\b|global)\b/i;

const TRACK_RULES = [
  ['AI/ML', /\b(ai|ml|genai|llm|agentic|deep\s*learning|neural|computer\s*vision|datanovathon|data\s*science)\b/i],
  ['Web3 / Blockchain', /\b(web3|blockchain|solidity|ethereum|solana|defi|crypto|onchain)\b/i],
  ['FinTech', /\b(fintech|quant|trading|finance|payments|banking)\b/i],
  ['Cybersecurity', /\b(cyber[a-z]*|security|ctf|infosec|cryptograph[a-z]*|appsec)\b/i],
  ['HealthTech', /\b(health|medtech|matrucare|healthcare|biotech|clinical)\b/i],
  ['Hardware & IoT', /\b(iot|hardware|robotics|embedded|fpga|autonomous|drone)\b/i],
  ['Sustainability / SDG', /\b(sdg|climate|green|sustainability|civic|agritech|clean\s*energy)\b/i],
  ['Developer Tools', /\b(devtool|open\s*source|woc|winter\s*of\s*code|api|cloud|devops|serverpod)\b/i],
  ['Product & Design', /\b(product\s*management|ui\/ux|design|figma|startup|entrepreneurship)\b/i],
];

export function extractTracks(input) {
  const explicit = Array.isArray(input.tracks) ? input.tracks : [];
  const tags = Array.isArray(input.tags) ? input.tags : [];
  const combined = [...explicit, ...tags]
    .map((t) => String(t || '').trim())
    .filter(Boolean);

  if (combined.length > 0) {
    return [...new Set(combined)].slice(0, 6);
  }

  const corpus = [input.title, input.organizer, input.description, input.venue]
    .filter(Boolean)
    .join(' ');
  const detected = [];
  for (const [label, pattern] of TRACK_RULES) {
    if (pattern.test(corpus)) detected.push(label);
  }
  return detected.length > 0 ? detected.slice(0, 5) : ['Open Innovation'];
}

export function inferCityAndState(input) {
  const rawCity = String(input.city || '').trim();
  const rawState = String(input.state || '').trim();
  if (rawCity && rawState) {
    return { city: rawCity, state: rawState };
  }

  const corpus = [rawCity, input.venue, input.location, input.organizer, input.title]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  for (const [needle, canonicalCity, canonicalState] of KNOWN_LOCATIONS) {
    if (corpus.includes(needle)) {
      return {
        city: rawCity || canonicalCity,
        state: rawState || canonicalState,
      };
    }
  }

  if (input.mode === 'ONLINE') {
    return { city: rawCity || 'Online (Pan-India)', state: rawState || 'India' };
  }

  return { city: rawCity || 'India', state: rawState || 'India' };
}

export function classifyHackathon(input) {
  const title = String(input.title || '');
  const organizer = String(input.organizer || '');
  const description = String(input.description || '');
  const prizePool = String(input.prizePool || '');
  const corpus = `${title} ${organizer} ${description} ${input.venue || ''} ${prizePool}`;

  const rawMode = String(input.mode || '').trim().toUpperCase();
  const mode =
    rawMode === 'ONLINE' || rawMode === 'HYBRID' || rawMode === 'OFFLINE'
      ? rawMode
      : 'OFFLINE';

  const { city, state } = inferCityAndState({ ...input, mode });
  const normalizedCity = normalizeCity(city);
  const isNcr = NCR_CITIES.has(normalizedCity);

  const hostCorpus = `${title} ${organizer} ${input.venue || ''}`;

  let level;
  if (JIIT_KEYWORDS.test(hostCorpus)) {
    level = 'COLLEGE';
  } else if (
    CORPORATE_ORGANIZER_KEYWORDS.test(organizer) ||
    CORPORATE_EVENT_KEYWORDS.test(corpus)
  ) {
    level = 'CORPORATE';
  } else if (
    NATIONAL_KEYWORDS.test(corpus) ||
    mode === 'ONLINE' ||
    Number(input.participantsCount || 0) >= 800
  ) {
    level = 'NATIONAL';
  } else {
    level = 'REGIONAL';
  }

  let scope;
  if (level === 'COLLEGE' || isNcr) {
    scope = 'NEAR_COLLEGE';
  } else if (mode === 'ONLINE' || normalizedCity.includes('online') || normalizedCity === 'india') {
    scope = 'ONLINE_NATIONAL';
  } else {
    scope = 'OTHER_CITY';
  }

  const tracks = extractTracks(input);

  return {
    level,
    mode,
    scope,
    city,
    state,
    tracks,
  };
}
