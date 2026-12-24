/**
 * Festivals that change how the fort looks. Dates come from JIIT's own
 * holiday list (2026-27, see jiit-calendar.mjs) and, for days outside that
 * academic year, the Government of India holiday list for central government
 * offices (DoPT). Fixed-date days repeat every year. Each festival shows for a
 * short window around its day; the window is decoration, not a holiday claim.
 */

/** @typedef {'diwali'|'holi'|'tricolour'|'lights'|'eid'} FestivalLook */

/** @type {Array<{ key: string, name: string, look: FestivalLook, from: string, to: string, greeting: string }>} */
export const DATED_FESTIVALS = [
  { key: 'dussehra-2026', name: 'Dussehra', look: 'lights', from: '2026-10-19', to: '2026-10-20', greeting: 'Happy Dussehra' },
  { key: 'diwali-2026', name: 'Diwali', look: 'diwali', from: '2026-11-05', to: '2026-11-09', greeting: 'Happy Diwali' },
  { key: 'gurpurab-2026', name: 'Guru Nanak Jayanti', look: 'lights', from: '2026-11-24', to: '2026-11-24', greeting: 'Gurpurab greetings' },
  { key: 'shivratri-2027', name: 'Maha Shivratri', look: 'lights', from: '2027-03-06', to: '2027-03-06', greeting: 'Happy Maha Shivratri' },
  { key: 'eid-2027', name: 'Eid-ul-Fitr', look: 'eid', from: '2027-03-09', to: '2027-03-10', greeting: 'Eid Mubarak' },
  { key: 'holi-2027', name: 'Holi', look: 'holi', from: '2027-03-21', to: '2027-03-23', greeting: 'Happy Holi' },
  { key: 'janmashtami-2026', name: 'Janmashtami', look: 'lights', from: '2026-09-04', to: '2026-09-04', greeting: 'Happy Janmashtami' },
  // Outside JIIT's 2026-27 list: DoPT central government holiday list 2027.
  { key: 'dussehra-2027', name: 'Dussehra', look: 'lights', from: '2027-10-08', to: '2027-10-09', greeting: 'Happy Dussehra' },
  { key: 'diwali-2027', name: 'Diwali', look: 'diwali', from: '2027-10-27', to: '2027-10-31', greeting: 'Happy Diwali' },
];

/** Same day every year (MM-DD, inclusive; a window may wrap past New Year). */
export const ANNUAL_FESTIVALS = [
  { key: 'republic', name: 'Republic Day', look: 'tricolour', from: '01-26', to: '01-26', greeting: 'Happy Republic Day' },
  { key: 'independence', name: 'Independence Day', look: 'tricolour', from: '08-15', to: '08-15', greeting: 'Happy Independence Day' },
  { key: 'christmas', name: 'Christmas', look: 'lights', from: '12-24', to: '12-25', greeting: 'Merry Christmas' },
  { key: 'new-year', name: 'New Year', look: 'lights', from: '12-31', to: '01-01', greeting: 'Happy New Year' },
];

export const FESTIVAL_LOOKS = /** @type {const} */ (['diwali', 'holi', 'tricolour', 'lights', 'eid']);

/** The festival on an India date (YYYY-MM-DD), or null. Dated festivals win. */
export function festivalOn(ymd) {
  const dated = DATED_FESTIVALS.find(f => f.from <= ymd && f.to >= ymd);
  if (dated) return dated;
  const md = ymd.slice(5);
  return ANNUAL_FESTIVALS.find(f => (f.from <= f.to ? f.from <= md && md <= f.to : md >= f.from || md <= f.to)) ?? null;
}

/** Today's date in India (YYYY-MM-DD). */
export function istYmd(ms = Date.now()) {
  return new Date(ms + 330 * 60000).toISOString().slice(0, 10);
}

/** The next festival starting after `ymd` (within a year), with its first day. */
export function nextFestival(ymd) {
  const start = Date.parse(`${ymd}T00:00:00Z`);
  const today = festivalOn(ymd);
  for (let i = 1; i <= 366; i += 1) {
    const day = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const f = festivalOn(day);
    if (f && f.key !== today?.key) return { festival: f, date: day };
  }
  return null;
}

/** What the fort does for each look, for the greeting card. */
const WISHES = {
  diwali: 'Diyas are lit along the castle walls and lanterns hang over every street tonight. Wishing you light, sweets and a bright semester.',
  holi: 'Colour is flying in the town square below the keep. Have a joyful, safe Holi.',
  tricolour: 'The tricolour flies from the keep and the gate today.',
  eid: 'Crescent lanterns hang over the gate and the bazaar tonight. Wishing you peace, joy and good food.',
  lights: 'Lanterns are strung across the town and the castle walls to mark the day.',
};

/**
 * The greeting card for a festival: its greeting, a first name if known,
 * and a line on how the fort is decorated.
 * @param {{ name: string, look: FestivalLook, greeting: string }} festival
 * @param {string | null} [firstName]
 */
export function festivalWish(festival, firstName = null) {
  return {
    title: firstName ? `${festival.greeting}, ${firstName}!` : `${festival.greeting}!`,
    body: WISHES[festival.look] ?? WISHES.lights,
  };
}
