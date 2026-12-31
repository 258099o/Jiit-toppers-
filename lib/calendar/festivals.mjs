/**
 * Festivals that change how the fort looks, and the light 2D effects drawn
 * when the 3D fort is off or still. Every movable date is taken from one of
 * two official lists; a day that neither lists is left out, never guessed:
 *
 *  - JIIT's own holiday list and calendar for 2026-27 (see jiit-calendar.mjs).
 *  - Government of India, DoPT Office Memorandum "Holidays to be observed in
 *    Central Government Offices during the year 2027", Annexures I and II:
 *    https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2026/11/2026112510.pdf
 *    (read 28 Dec 2026).
 *
 * Fixed-date days repeat every year. Eid depends on the sighting of the moon,
 * so both Eids show for two days. The window is decoration, not a holiday
 * claim. Good Friday, Muharram and Guru Tegh Bahadur's martyrdom day are days
 * of mourning and are deliberately not decorated.
 */

/** @typedef {'diwali'|'holi'|'tricolour'|'lights'|'eid'|'snow'|'newyear'|'bonfire'|'kites'|'petals'|'diyas'|'confetti'|'gurpurab'} FestivalLook */

/** @typedef {{ key: string, name: string, look: FestivalLook, from: string, to: string, greeting: string, wish?: string }} Festival */

/** @type {Festival[]} */
export const DATED_FESTIVALS = [
  // JIIT holiday list 2026-27 (2026 dates).
  { key: 'rakhi-2026', name: 'Raksha Bandhan', look: 'lights', from: '2026-08-28', to: '2026-08-28', greeting: 'Happy Raksha Bandhan' },
  { key: 'janmashtami-2026', name: 'Janmashtami', look: 'lights', from: '2026-09-04', to: '2026-09-04', greeting: 'Happy Janmashtami' },
  { key: 'dussehra-2026', name: 'Dussehra', look: 'lights', from: '2026-10-19', to: '2026-10-20', greeting: 'Happy Dussehra' },
  { key: 'diwali-2026', name: 'Diwali', look: 'diwali', from: '2026-11-05', to: '2026-11-09', greeting: 'Happy Diwali' },
  { key: 'gurpurab-2026', name: 'Guru Nanak Jayanti', look: 'gurpurab', from: '2026-11-24', to: '2026-11-24', greeting: 'Gurpurab greetings' },

  // Lohri is the evening before Makar Sankranti: DoPT 2027 II.2, 14 January.
  { key: 'lohri-2027', name: 'Lohri', look: 'bonfire', from: '2027-01-13', to: '2027-01-13', greeting: 'Happy Lohri', wish: 'Bonfires are lit for the longest nights of winter. Wishing you warmth, rewri and gajak, and good company.' },
  { key: 'sankranti-2027', name: 'Makar Sankranti', look: 'kites', from: '2027-01-14', to: '2027-01-14', greeting: 'Happy Makar Sankranti' },
  // DoPT 2027 II.3: Pongal and Guru Gobind Singh's birthday share the day.
  { key: 'pongal-2027', name: 'Pongal and Guru Gobind Singh Jayanti', look: 'lights', from: '2027-01-15', to: '2027-01-15', greeting: 'Pongal and Gurpurab greetings' },
  // DoPT 2027 II.4.
  { key: 'basant-2027', name: 'Vasant Panchami', look: 'petals', from: '2027-02-11', to: '2027-02-11', greeting: 'Happy Vasant Panchami', wish: 'Yellow petals for the first day of spring. May Saraswati bless your books and your exams.' },
  // JIIT academic calendar 2026-27.
  { key: 'jyc-2027', name: 'JYC Function', look: 'confetti', from: '2027-02-27', to: '2027-02-28', greeting: 'Happy JYC weekend', wish: 'Balloons are up for the JYC function on campus. Enjoy the shows.' },
  // JIIT holiday list; DoPT 2027 II.9.
  { key: 'shivratri-2027', name: 'Maha Shivratri', look: 'diyas', from: '2027-03-06', to: '2027-03-06', greeting: 'Happy Maha Shivratri' },
  // JIIT lists 9 March, DoPT 2027 I.2 lists 10 March; the moon decides.
  { key: 'eid-2027', name: 'Eid-ul-Fitr', look: 'eid', from: '2027-03-09', to: '2027-03-10', greeting: 'Eid Mubarak' },
  // JIIT marks 22-23 March as Holi; DoPT 2027 II.10 and I.3 name the days: Holika Dahan 22, Holi 23.
  { key: 'holika-2027', name: 'Holika Dahan', look: 'bonfire', from: '2027-03-22', to: '2027-03-22', greeting: 'Happy Holika Dahan', wish: 'Bonfires are lit tonight, and the colours come out tomorrow. Have a warm, safe evening.' },
  { key: 'holi-2027', name: 'Holi', look: 'holi', from: '2027-03-23', to: '2027-03-23', greeting: 'Happy Holi' },
  // DoPT 2027 II.11.
  { key: 'easter-2027', name: 'Easter', look: 'petals', from: '2027-03-28', to: '2027-03-28', greeting: 'Happy Easter', wish: 'Spring petals are drifting by today. Wishing you hope and a fresh start.' },
  // DoPT 2027 II.12: first Navratra, Ugadi, Gudi Padwa and Cheti Chand.
  { key: 'chaitra-2027', name: 'Chaitra Navratri and Ugadi', look: 'petals', from: '2027-04-07', to: '2027-04-07', greeting: 'Happy Navratri and Ugadi' },
  // JIIT holiday list (Ambedkar Jayanti); DoPT 2027 II.13 (Vaisakhi).
  { key: 'baisakhi-2027', name: 'Baisakhi and Ambedkar Jayanti', look: 'petals', from: '2027-04-14', to: '2027-04-14', greeting: 'Happy Baisakhi and Ambedkar Jayanti', wish: 'Marigolds for the harvest, and for Dr Ambedkar, who told students to educate, agitate and organise.' },
  // JIIT holiday list; DoPT 2027 I.5, I.6 and I.8.
  { key: 'ramnavami-2027', name: 'Ram Navami', look: 'diyas', from: '2027-04-15', to: '2027-04-15', greeting: 'Happy Ram Navami' },
  { key: 'mahavir-2027', name: 'Mahavir Jayanti', look: 'diyas', from: '2027-04-19', to: '2027-04-19', greeting: 'Mahavir Jayanti greetings' },
  // DoPT 2027 I.7, 17 May; the moon decides.
  { key: 'eid-adha-2027', name: 'Eid-ul-Adha', look: 'eid', from: '2027-05-17', to: '2027-05-18', greeting: 'Eid Mubarak' },
  { key: 'buddha-2027', name: 'Buddha Purnima', look: 'diyas', from: '2027-05-20', to: '2027-05-20', greeting: 'Buddha Purnima greetings' },
  // DoPT 2027 II.16, II.18, I.12, II.19 and II.20.
  { key: 'rath-2027', name: 'Rath Yatra', look: 'petals', from: '2027-07-05', to: '2027-07-05', greeting: 'Happy Rath Yatra' },
  { key: 'rakhi-2027', name: 'Raksha Bandhan', look: 'lights', from: '2027-08-17', to: '2027-08-17', greeting: 'Happy Raksha Bandhan' },
  { key: 'janmashtami-2027', name: 'Janmashtami', look: 'lights', from: '2027-08-25', to: '2027-08-25', greeting: 'Happy Janmashtami' },
  { key: 'ganesh-2027', name: 'Ganesh Chaturthi', look: 'petals', from: '2027-09-04', to: '2027-09-04', greeting: 'Happy Ganesh Chaturthi' },
  { key: 'onam-2027', name: 'Onam', look: 'petals', from: '2027-09-12', to: '2027-09-12', greeting: 'Happy Onam' },
  // DoPT 2027 II.21-23 (Saptami, Ashtami, Navami) and I.14 (Vijaya Dashami).
  { key: 'navratri-2027', name: 'Navratri and Durga Puja', look: 'diyas', from: '2027-10-06', to: '2027-10-08', greeting: 'Happy Navratri' },
  { key: 'dussehra-2027', name: 'Dussehra', look: 'bonfire', from: '2027-10-09', to: '2027-10-09', greeting: 'Happy Dussehra', wish: 'Fires are lit for the victory of good over evil. Watch the Ravan Dahan from a safe distance.' },
  // DoPT 2027 II.26 (28 Oct), I.15 (29 Oct), II.27 and II.28 (30 and 31 Oct).
  { key: 'diwali-2027', name: 'Diwali', look: 'diwali', from: '2027-10-27', to: '2027-10-31', greeting: 'Happy Diwali' },
  // DoPT 2027 II.29 and I.16.
  { key: 'chhath-2027', name: 'Chhath Puja', look: 'diyas', from: '2027-11-04', to: '2027-11-04', greeting: 'Chhath Puja greetings' },
  { key: 'gurpurab-2027', name: 'Guru Nanak Jayanti', look: 'gurpurab', from: '2027-11-14', to: '2027-11-14', greeting: 'Gurpurab greetings' },
];

/** Same day every year (MM-DD, inclusive; a window may wrap past New Year). @type {Festival[]} */
export const ANNUAL_FESTIVALS = [
  { key: 'republic', name: 'Republic Day', look: 'tricolour', from: '01-26', to: '01-26', greeting: 'Happy Republic Day' },
  { key: 'independence', name: 'Independence Day', look: 'tricolour', from: '08-15', to: '08-15', greeting: 'Happy Independence Day' },
  { key: 'teachers', name: 'Teachers’ Day', look: 'petals', from: '09-05', to: '09-05', greeting: 'Happy Teachers’ Day', wish: 'Flowers for everyone who taught you something this year. A good day to say thank you.' },
  { key: 'engineers', name: 'Engineer’s Day', look: 'confetti', from: '09-15', to: '09-15', greeting: 'Happy Engineer’s Day', wish: 'Balloons are up for Sir M. Visvesvaraya’s birthday, and for everyone here building something.' },
  { key: 'gandhi', name: 'Gandhi Jayanti', look: 'diyas', from: '10-02', to: '10-02', greeting: 'Gandhi Jayanti greetings', wish: 'Quiet lamps today, for truth and non-violence.' },
  { key: 'children', name: 'Children’s Day', look: 'confetti', from: '11-14', to: '11-14', greeting: 'Happy Children’s Day' },
  { key: 'christmas', name: 'Christmas', look: 'snow', from: '12-24', to: '12-25', greeting: 'Merry Christmas' },
  { key: 'new-year', name: 'New Year', look: 'newyear', from: '12-31', to: '01-10', greeting: 'Happy New Year' },
];

export const FESTIVAL_LOOKS = /** @type {const} */ ([
  'diwali', 'holi', 'tricolour', 'lights', 'eid', 'snow', 'newyear', 'bonfire', 'kites', 'petals', 'diyas', 'confetti', 'gurpurab',
]);

/**
 * The biggest festivals dress the site up early, this many days before their
 * window opens. Keyed without the year. Two for Guru Nanak Jayanti, the days
 * of the prabhat pheris.
 */
const LEAD_DAYS = { christmas: 5, 'new-year': 5, diwali: 5, holi: 5, eid: 3, 'eid-adha': 3, gurpurab: 2 };

/** The festival on an India date (YYYY-MM-DD), or null. Dated festivals win. */
export function festivalOn(ymd) {
  const dated = DATED_FESTIVALS.find(f => f.from <= ymd && f.to >= ymd);
  if (dated) return dated;
  const md = ymd.slice(5);
  return ANNUAL_FESTIVALS.find(f => (f.from <= f.to ? f.from <= md && md <= f.to : md >= f.from || md <= f.to)) ?? null;
}

/**
 * The big festival `ymd` is dressed up early for, with its first day, or null.
 * A festival on the day itself always comes first.
 */
export function comingFestival(ymd) {
  if (festivalOn(ymd)) return null;
  const start = Date.parse(`${ymd}T00:00:00Z`);
  for (let i = 1; i <= Math.max(...Object.values(LEAD_DAYS)); i += 1) {
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const festival = festivalOn(date);
    if (festival && i <= (LEAD_DAYS[festival.key.replace(/-20\d\d$/, '')] ?? 0)) return { festival, date };
  }
  return null;
}

/** Every festival once (its latest dates), January to December, for the preview list. */
export function festivalsToPreview() {
  const byName = new Map();
  for (const f of [...DATED_FESTIVALS, ...ANNUAL_FESTIVALS]) byName.set(f.name, f);
  const monthDay = f => f.from.slice(-5);
  return [...byName.values()].sort((a, b) => monthDay(a).localeCompare(monthDay(b)));
}

/** The festival a student is previewing today, or null. A preview ends with the day it was picked. */
export function previewedFestival(prefs, ymd) {
  if (!prefs || prefs.festival === 'auto' || prefs.festival === 'none' || prefs.previewDay !== ymd) return null;
  return festivalsToPreview().find(f => f.key === prefs.festival) ?? null;
}

/** What to show on `ymd` given the student's choice: nothing, their preview, the day's own festival, or a big one coming up. */
export function activeFestival(prefs, ymd) {
  if (prefs?.festival === 'none') return null;
  return previewedFestival(prefs, ymd) ?? festivalOn(ymd) ?? comingFestival(ymd)?.festival ?? null;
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

/** What each look shows, for the greeting card. Snow is always called a decoration, never weather. */
const WISHES = {
  diwali: 'Diyas are lit along the castle walls and lanterns hang over every street tonight. Wishing you light, sweets and a bright semester.',
  holi: 'Colour is flying in the town square below the keep. Have a joyful, safe Holi.',
  tricolour: 'The tricolour flies today, with saffron, white and green kites in the sky.',
  eid: 'Crescent lanterns are up tonight. Wishing you peace, joy and good food.',
  lights: 'Strings of lights are up to mark the day.',
  snow: 'The page is dressed in make-believe snow for the season. Wishing you warmth, cake and a restful break.',
  newyear: 'Make-believe snow by day and festive castle & village lights with fireworks after dark through 10 January. Wishing you good health, good friends and good grades this year.',
  bonfire: 'Bonfires are lit this evening. Wishing you warmth and good company.',
  kites: 'The sky is full of kites today. Wishing you til-gud, sunshine and a clear sky.',
  petals: 'Marigold petals are drifting by to mark the day.',
  diyas: 'Lamps are lit to mark the day. Wishing you peace.',
  confetti: 'Balloons and confetti are up to mark the day.',
  gurpurab: 'Marigold garlands and lamps are up for Guru Nanak Jayanti. Wishing you peace, honest work and langar shared with everyone.',
};

/**
 * The greeting card for a festival: its greeting, a first name if known,
 * and a line on how the page is decorated.
 * @param {{ name: string, look: FestivalLook, greeting: string, wish?: string }} festival
 * @param {string | null} [firstName]
 */
export function festivalWish(festival, firstName = null) {
  return {
    title: firstName ? `${festival.greeting}, ${firstName}!` : `${festival.greeting}!`,
    body: festival.wish ?? WISHES[festival.look] ?? WISHES.lights,
  };
}
