/**
 * One page for every festival and campus fest (/events/<slug>). Dates are not
 * kept here: festival dates come from festivals.mjs and observances.mjs, and
 * campus dates from jiit-calendar.mjs, JIIT's own posts (`held`, linked) or
 * fest-dates.mjs, where newly announced dates go. A fest whose next
 * date nobody has published says so instead of guessing.
 */
import { ANNUAL_FESTIVALS, DATED_FESTIVALS, istYmd } from './festivals.mjs';
import { calendarEntries, JIIT_CALENDAR_SOURCE } from './jiit-calendar.mjs';
import { FEST_DATES } from './fest-dates.mjs';
import { OBSERVANCES } from './observances.mjs';

/** @typedef {import('./events.d.mts').EventPage} EventPage */

export const DOPT_2027 = {
  label: 'Government of India holiday list 2027 (DoPT)',
  url: 'https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2026/11/2026112510.pdf',
};
const JIIT = { label: JIIT_CALENDAR_SOURCE.label, url: JIIT_CALENDAR_SOURCE.url };
const FESTS = { label: 'JIIT: Annual fests', url: 'https://www.jiit.ac.in/existing-student/life-@-jiit/annual-fests' };
const CAMPUS_LIFE = { label: 'JIIT: Clubs, events and campus life', url: 'https://www.jiit.ac.in/blog/campus-life-at-jiit-noida' };
const HAPPENING = { label: 'JIIT: What’s happening', url: 'https://www.jiit.ac.in/whats-happening-@-jiit' };

/** Where the site is decorated for longer than the day itself, the day itself. */
const DAY = {
  'dussehra-2026': ['2026-10-20', '2026-10-20'],
  'diwali-2026': ['2026-11-07', '2026-11-08'],
  'diwali-2027': ['2027-10-29', '2027-10-29'],
  christmas: ['12-25', '12-25'],
  'new-year': ['01-01', '01-01'],
};

const MOON = 'The day depends on the sighting of the moon, so it can move by a day.';

/** `base` is the festival's key in festivals.mjs without its year. */
const FESTIVALS = [
  { base: 'new-year', slug: 'new-year', about: 'The calendar turns over, and so does the semester: the winter break ends within days and even semester classes begin.', marks: ['Midnight countdowns and fireworks', 'Resolutions, kept or not', 'A last long sleep before classes'] },
  { base: 'lohri', slug: 'lohri', about: 'A Punjabi winter festival held the evening before Makar Sankranti. Families and neighbours gather round a bonfire to mark the end of the coldest nights and look ahead to the harvest.', marks: ['A bonfire, with til and popcorn thrown in', 'Rewri, gajak, peanuts and makki di roti', 'Folk songs about Dulla Bhatti, and bhangra'] },
  { base: 'sankranti', slug: 'makar-sankranti', about: 'The sun’s move into Makara, or Capricorn, and the start of longer days. It follows the sun rather than the moon, so it falls in mid-January every year.', marks: ['Kites over every rooftop', 'Til-gud laddoos and khichdi', 'A dip in the river at dawn'] },
  { base: 'pongal', slug: 'pongal', name: 'Pongal', about: 'The Tamil harvest festival, named after the rice dish left to boil over for plenty. In 2027 it shares the day with Guru Gobind Singh Jayanti.', marks: ['Sweet pongal cooked in a new pot', 'Kolam drawn at the doorstep', 'Thanks to the sun, and to the cattle'] },
  { base: 'republic', slug: 'republic-day', about: 'The Constitution of India came into force on 26 January 1950. The day is marked with the parade on Kartavya Path in Delhi and flag hoisting across the country.', marks: ['Flag hoisting', 'The morning parade from Kartavya Path', 'Patriotic songs and tricolour sweets'] },
  { base: 'basant', slug: 'vasant-panchami', about: 'The first sign of spring, and the day of Saraswati, goddess of learning, music and the arts. Many students place their books before her and take a morning off from reading them.', marks: ['Yellow clothes and yellow sweets', 'Saraswati Puja, with books and instruments', 'Mustard fields in flower'] },
  { base: 'shivratri', slug: 'maha-shivratri', about: 'The great night of Shiva. Many people fast through the day and stay awake through the night in prayer.', marks: ['A day-long fast', 'Night-long prayer and chanting', 'Milk, water and bel leaves offered at the temple'] },
  { base: 'eid', slug: 'eid-ul-fitr', note: MOON, about: 'The festival that ends Ramadan, the month of fasting. The day opens with prayer and giving to those in need, then goes on with visits to family and friends.', marks: ['Eid prayer in the morning', 'Sewaiyan and sheer khurma', 'Hugs, new clothes and eidi'] },
  { base: 'holika', slug: 'holika-dahan', about: 'The night before Holi. A bonfire recalls Prahlad, saved from the fire by his faith while Holika burned, and the victory of good over evil.', marks: ['A community bonfire after sunset', 'Roasted grain and coconut', 'The last quiet evening before the colours'] },
  { base: 'holi', slug: 'holi', about: 'The festival of colours and the welcome to spring. For one morning everyone is the same shade of everything.', marks: ['Gulal and water', 'Gujiya and thandai', 'Old clothes, and oil in your hair before you go out'] },
  { base: 'easter', slug: 'easter', about: 'Christians celebrate the resurrection of Jesus on Easter Sunday, two days after Good Friday. The date follows the spring moon, so it changes each year.', marks: ['Sunrise and Sunday services', 'Decorated eggs', 'A family meal'] },
  { base: 'chaitra', slug: 'chaitra-navratri', about: 'Nine nights for the goddess Durga begin in the month of Chaitra. The first day is also the new year in much of India: Ugadi in the Deccan, Gudi Padwa in Maharashtra and Cheti Chand for Sindhis.', marks: ['Fasting, and vrat food', 'Ugadi pachadi, with every taste in one bowl', 'A gudi raised outside the home'] },
  { base: 'baisakhi', slug: 'baisakhi', name: 'Baisakhi', about: 'Punjab’s harvest festival, and the day the Khalsa was founded in 1699. In 2027 it shares 14 April with Ambedkar Jayanti, a JIIT holiday.', marks: ['Nagar kirtan and langar', 'Bhangra and gidda', 'Fairs in the fields'] },
  { base: 'ramnavami', slug: 'ram-navami', about: 'The birth of Lord Rama, on the ninth day of Chaitra Navratri.', marks: ['Readings from the Ramayana', 'Processions and temple visits', 'Panakam, and the end of the Navratri fast'] },
  { base: 'mahavir', slug: 'mahavir-jayanti', about: 'The birth of Mahavira, the twenty-fourth Tirthankara of Jainism, who taught non-violence, truth and having no more than you need.', marks: ['Processions with his image', 'Prayers and lectures', 'Giving to charity'] },
  { base: 'eid-adha', slug: 'eid-ul-adha', note: MOON, about: 'The festival of sacrifice, remembering Ibrahim’s willingness to give up what he loved most. It falls in the season of the Hajj pilgrimage.', marks: ['Eid prayer in the morning', 'Food shared with family, neighbours and those in need', 'Visits and feasts'] },
  { base: 'buddha', slug: 'buddha-purnima', about: 'The full moon that marks the birth of Gautama Buddha. By tradition his enlightenment and passing are remembered on the same day.', marks: ['Lamps and prayer at the vihara', 'Meditation', 'Kheer, and simple vegetarian food'] },
  { base: 'rath', slug: 'rath-yatra', about: 'The chariot festival of Puri in Odisha. Jagannath, Balabhadra and Subhadra ride through the streets on towering wooden chariots pulled by the crowd.', marks: ['Three great chariots, built new each year', 'Thousands on the ropes', 'Local processions in many cities'] },
  { base: 'independence', slug: 'independence-day', about: 'India became independent on 15 August 1947. The Prime Minister raises the flag at the Red Fort and speaks to the nation.', marks: ['Flag hoisting on campus and at home', 'The address from the Red Fort', 'Kites over Delhi'] },
  { base: 'rakhi', slug: 'raksha-bandhan', about: 'A thread tied on the wrist, and a promise to look out for each other. If you live in the hostel, yours may come by post.', marks: ['Rakhis tied on brothers, sisters and friends', 'Sweets and small gifts', 'A long phone call home'] },
  { base: 'janmashtami', slug: 'janmashtami', about: 'The birth of Krishna, celebrated at midnight.', marks: ['Fasting until midnight', 'Dahi handi and human pyramids', 'Makhan, mishri and decorated cradles'] },
  { base: 'ganesh', slug: 'ganesh-chaturthi', about: 'Ganesha, remover of obstacles, comes home. The celebrations can last up to ten days and end with the immersion.', marks: ['Clay idols and daily aarti', 'Modaks', 'Visarjan, with a promise to return next year'] },
  { base: 'teachers', slug: 'teachers-day', about: 'The birthday of Dr Sarvepalli Radhakrishnan, philosopher, teacher and President of India. When students wanted to celebrate it, he asked them to honour teachers instead.', marks: ['A thank-you to someone who taught you well', 'Cards and flowers', 'Students taking the class for a day'] },
  { base: 'onam', slug: 'onam', about: 'Kerala’s harvest festival, and the yearly homecoming of the beloved King Mahabali.', marks: ['Pookalam, carpets of fresh flowers', 'Onasadya, a feast on a banana leaf', 'Snake boat races'] },
  { base: 'engineers', slug: 'engineers-day', about: 'The birthday of Sir M. Visvesvaraya, born in 1861, who built dams, flood defences and a good part of modern Mysuru. A day for everyone here learning to build things.', marks: ['Talks, demos and project shows', 'Something finally compiling', 'A thought for the people who use what you build'] },
  { base: 'gandhi', slug: 'gandhi-jayanti', about: 'The birthday of Mahatma Gandhi, born on 2 October 1869. The United Nations keeps the same day as the International Day of Non-Violence.', marks: ['Prayer meetings and bhajans', 'Cleaning and volunteering', 'A national holiday'] },
  { base: 'navratri', slug: 'navratri-durga-puja', note: 'These dates are Saptami, Ashtami and Navami, the last three days of the nine nights.', about: 'Nine nights for the goddess Durga. Gujarat dances garba, and Bengal builds pandals and stays out until morning.', marks: ['Garba and dandiya', 'Pandal-hopping and bhog', 'Kanya puja at the end of the fast'] },
  { base: 'dussehra', slug: 'dussehra', about: 'Rama’s victory over Ravana, and Durga’s over Mahishasura. Good wins, loudly.', marks: ['Ramlila, then Ravan Dahan after dark', 'Sindoor khela and the immersion of Durga', 'About twenty days to go until Diwali'] },
  { base: 'diwali', slug: 'diwali', about: 'The festival of lights. Rows of diyas are lit for Rama’s return to Ayodhya and to welcome Lakshmi home. The days around it hold Dhanteras, Govardhan Puja and Bhai Dooj.', marks: ['Diyas, rangoli and Lakshmi Puja', 'Sweets sent to everyone you know', 'Most of the hostel on a train home'] },
  { base: 'chhath', slug: 'chhath-puja', about: 'A festival of the sun, kept above all by people from Bihar, Jharkhand and eastern Uttar Pradesh. It asks for a strict fast and is held at the water’s edge.', marks: ['Offerings to the setting sun, then the rising one', 'Thekua, fruit and sugarcane', 'Folk songs by the river'] },
  { base: 'children', slug: 'childrens-day', about: 'The birthday of Jawaharlal Nehru, India’s first Prime Minister, who was fond of children and known to them as Chacha Nehru.', marks: ['School fairs and games', 'Books and sweets', 'One day of not acting your age'] },
  { base: 'gurpurab', slug: 'guru-nanak-jayanti', about: 'The birth of Guru Nanak, founder of Sikhism, who taught honest work, sharing with others and remembering God.', marks: ['Prabhat pheris at dawn', 'Akhand Path and kirtan', 'Langar, open to everyone'] },
  { base: 'christmas', slug: 'christmas', about: 'Christians celebrate the birth of Jesus on 25 December. It falls in JIIT’s winter vacation, so most of the campus is at home.', marks: ['Midnight service and carols', 'Trees, stars and cribs', 'Plum cake'] },
];

/** Fests and gatherings at JIIT. `calendar` is the title used in jiit-calendar.mjs, which supplies any future date. */
const CAMPUS = [
  { slug: 'jyc-function', name: 'JYC Function', look: 'confetti', calendar: 'JYC Function', festival: 'jyc', about: 'Two days set aside on the institute’s calendar for the JIIT Youth Club, the student body that runs the hubs and the fests. The calendar gives the days only; the club announces the programme.', marks: ['A full weekend, Saturday and Sunday', 'Organised by the JIIT Youth Club', 'Programme to come from the club'], links: [JIIT, CAMPUS_LIFE] },
  { slug: 'impressions', name: 'Impressions', look: 'confetti', held: ['2026-04-11', '2026-04-12'], about: 'JIIT’s two-day annual techno-cultural-managerial festival, founded by Jaiprakash Sewa Sansthan. It mixes stage events with programming, robotics and business contests.', marks: ['Voice of Impressions, Euphonium and Antakshari, run by the music hub', 'Programming, robotics and B-plan contests', 'Talk shows and panel discussions'], links: [{ label: 'JIIT Youth Club on Instagram: Impressions ’26', url: 'https://www.instagram.com/reel/DWyHG9rkfip/' }, FESTS, CAMPUS_LIFE] },
  { slug: 'converge', name: 'Converge', look: 'lights', held: ['2026-03-14', '2026-03-15'], about: 'The annual cultural and technical fest at the Sector 128 campus, run by the JIIT Youth Club over two days.', marks: ['Cultural and technical events side by side', 'Held at the Sector 128 campus in 2026', 'Organised by the JIIT Youth Club'], links: [{ label: 'JIIT on Facebook: Converge 2026', url: 'https://www.facebook.com/jiitofficial/posts/converge-2026-annual-cultural-technical-fest-get-ready-for-two-days-of-creativit/1233348102261453/' }, CAMPUS_LIFE] },
  { slug: 'cyber-srishti', name: 'Cyber Srishti', look: 'lights', about: 'JIIT’s two-day annual technical festival. Unlike Impressions, it is technical from start to finish, and draws teams from other colleges, mostly around NCR.', marks: ['Project exhibition in software, hardware and biotech', 'Robotics, programming contests and a hackathon', 'Quizzes, talks, papers and a start-up contest'], links: [FESTS, CAMPUS_LIFE] },
  { slug: 'ebullience', name: 'Ebullience', look: 'confetti', held: ['2026-08-14', '2026-08-14'], about: 'The welcome function for first-year students, held a few weeks after classes begin. For many it is the first evening the campus feels like theirs.', marks: ['Performances for the new batch', 'First meeting with the student hubs', 'Seniors being unusually nice'], links: [JIIT] },
  { slug: 'convocation', name: 'Convocation', look: 'lights', held: ['2026-08-23', '2026-08-23'], about: 'The day degrees are conferred and medals presented, in front of teachers and family. The eleventh annual convocation was held in August 2026.', marks: ['Degrees and medals', 'A chief guest’s address', 'Gowns, parents and photos'], links: [{ label: 'JIIT on YouTube: 11th Annual Convocation', url: 'https://www.youtube.com/watch?v=9XHkorqPfVY' }] },
  { slug: 'ethnic-day', name: 'Ethnic Day (Sector 128)', look: 'lights', held: ['2026-10-22', '2026-10-22'], about: 'An afternoon and evening of dandiya on the main ground of the Sector 128 campus, run by the JIIT Youth Club there.', marks: ['Bring your own dandiya', 'Ethnic wear', 'Garba on the main ground'], links: [{ label: 'JYC 128 on Instagram: Ethnic Day', url: 'https://www.instagram.com/reel/DerwOuITKhO/' }] },
  { slug: 'ethnic-evening', name: 'Ethnic Evening', look: 'lights', held: ['2026-11-03', '2026-11-03'], about: 'A night of traditional dress, dance and music, presented by the JIIT Youth Club and the cultural hub Jhankaar, followed by a DJ.', marks: ['Your best ethnic wear', 'Dance and music from the hubs', 'A DJ to finish'], links: [{ label: 'JIIT Youth Club on Instagram: Ethnic Evening', url: 'https://www.instagram.com/p/DfBoCLtMOxR/' }, { label: 'Nrityang on Instagram: the date', url: 'https://www.instagram.com/reel/DfCO4LOIQe3/' }] },
  { slug: 'icsc-2027', name: 'ICSC 2027', look: 'lights', held: ['2027-01-14', '2027-01-16'], about: 'The 11th International Conference on Signal Processing and Communication, held in person at JIIT Noida. Its tracks run from communication and VLSI to machine learning and assistive robotics.', marks: ['Research papers in six tracks', 'Keynotes and tutorials', 'A chance to hear researchers from elsewhere'], links: [HAPPENING] },
  { slug: 'icabb-2027', name: 'ICABB 2027', look: 'lights', held: ['2027-01-28', '2027-01-30'], about: 'The 10th International Conference on Advances in Biosciences and Biotechnology. This year’s theme is medicinal plants and agricultural biotechnology.', marks: ['Held in the JIIT Auditorium and LT-4', 'Medical, plant and nano biotechnology', 'Bioinformatics and AI sessions'], links: [HAPPENING] },
  { slug: 'agentic-ai-summit', name: 'Jaypee Agentic AI Summit', look: 'lights', held: ['2026-10-30', '2026-10-31'], about: 'An international summit on agentic AI at the Sector 128 campus, with talks, research discussions and a hackathon. The 2026 edition was called JAI 2026.', marks: ['Talks from researchers and industry', 'An agentic AI hackathon', 'An expo and time to meet people'], links: [{ label: 'JIIT on Instagram: JAI 2026', url: 'https://www.instagram.com/p/De9QuQvAeh1/' }] },
  { slug: 'sih-internal-hackathon', name: 'SIH Internal Hackathon', look: 'confetti', held: ['2026-08-24', '2026-08-25'], about: 'JIIT’s own round for the Smart India Hackathon, the national contest where student teams build answers to real problems. It is open to all JIIT students.', marks: ['Two days of building', 'Real problem statements', 'A step towards the national Smart India Hackathon'], links: [{ label: 'JIIT on Instagram: SIH 2026 Internal Hackathon', url: 'https://www.instagram.com/p/DcLAMIAnxHN/' }] },
  { slug: 'startup-summit', name: 'Startup Summit', look: 'lights', held: ['2025-08-20', '2025-08-21'], about: 'A two-day summit and project exhibition by JIIT’s Innovation Council and the µCR hub of the CSE and IT department.', marks: ['A hands-on session to work on ideas', 'An exhibition of student projects', 'More than 150 students came in 2025'], links: [{ label: 'JIIT on Instagram: Startup Summit', url: 'https://www.instagram.com/reel/DNr6Xnx0qCO/' }] },
  { slug: 'alumni-meet', name: 'JIIT Alumni Meet', look: 'lights', held: ['2026-12-19', '2026-12-19'], about: 'Former students come back to campus to meet their teachers, their friends and the people now sitting in their seats.', marks: ['Old batches back on campus', 'Stories about how much worse the mess was', 'A good day to ask about jobs and higher studies'], links: [JIIT, { label: 'JIIT Alumni Cell', url: 'https://www.jiit.ac.in/alumni/alumni-cell' }] },
  { slug: 'farewell', name: 'Farewell', look: 'lights', calendar: 'Farewell', about: 'The last evening together for the graduating batch, held just before the end-semester exams.', marks: ['Sarees, suits and too many photos', 'Speeches that go on a little long', 'Goodbyes, then one more exam'], links: [JIIT] },
];

const baseOf = key => key.replace(/-20\d\d$/, '');
const single = ([from, to]) => ({ from, to });

/** @returns {EventPage[]} */
function build() {
  const festivals = FESTIVALS.map(({ base, ...page }) => {
    const annual = ANNUAL_FESTIVALS.find(f => f.key === base);
    const dated = DATED_FESTIVALS.filter(f => baseOf(f.key) === base);
    const latest = annual ?? dated[dated.length - 1];
    const day = f => single(DAY[f.key] ?? [f.from, f.to]);
    const links = [];
    if (dated.some(f => f.from < '2027-07-01')) links.push(JIIT);
    if (dated.some(f => f.from >= '2027-01-01')) links.push(DOPT_2027);
    return {
      name: latest.name, ...page, kind: 'festival', look: latest.look, greeting: latest.greeting, previewKey: latest.key,
      annual: annual ? day(annual) : null, dates: dated.map(day), links,
    };
  });
  const campus = CAMPUS.map(({ calendar, held, festival, ...page }) => {
    const dates = [...(held ? [held] : []), ...(FEST_DATES[page.slug] ?? [])].map(single);
    for (const e of calendarEntries()) if (calendar && e.title === calendar) dates.push({ from: e.start, to: e.end ?? e.start });
    dates.sort((a, b) => a.from.localeCompare(b.from));
    const preview = festival ? DATED_FESTIVALS.find(f => baseOf(f.key) === festival) : null;
    return { ...page, kind: 'campus', greeting: null, previewKey: preview?.key ?? null, annual: null, dates };
  });
  const observances = OBSERVANCES.map(({ annual, dates = [], jiit, links = [], ...page }) => ({
    ...page, kind: 'festival', greeting: null, previewKey: null,
    annual: annual ? { from: annual, to: annual } : null, dates: dates.map(single),
    links: [...links, ...(jiit ? [JIIT] : []), ...(dates.length ? [DOPT_2027] : [])],
  }));
  return [...campus, ...festivals, ...observances];
}

/** @type {EventPage[]} */
export const EVENTS = build();

export const eventBySlug = slug => EVENTS.find(e => e.slug === slug) ?? null;

/** The page for a festival from festivals.mjs, or null. */
export function eventForFestival(key) {
  const base = baseOf(key);
  return EVENTS.find(e => e.previewKey && baseOf(e.previewKey) === base) ?? null;
}

/** The date now running or next to come on `ymd`, or null when none has been published. */
export function nextDate(event, ymd) {
  if (event.annual) {
    const year = Number(ymd.slice(0, 4));
    for (const y of [year, year + 1]) if (`${y}-${event.annual.to}` >= ymd) return { from: `${y}-${event.annual.from}`, to: `${y}-${event.annual.to}` };
  }
  return event.dates.find(d => d.to >= ymd) ?? null;
}

/** The last checked date before `ymd`, or null. Same-day-every-year festivals need none. */
export function lastDate(event, ymd) {
  return event.dates.filter(d => d.to < ymd).at(-1) ?? null;
}

/** Every event with its next date, soonest first; those with no published date come last. */
export function eventsByDate(ymd = istYmd()) {
  return EVENTS.map(event => ({ event, date: nextDate(event, ymd) }))
    .sort((a, b) => (a.date?.from ?? '9999').localeCompare(b.date?.from ?? '9999'));
}

/**
 * The event to announce on `ymd`: on now, or the next to come. Quiet days are
 * never announced, and nothing else is announced on one.
 */
export function upcomingEvent(ymd) {
  const rows = eventsByDate(ymd).filter(row => row.date);
  if (rows.some(row => row.event.look === null && row.date.from <= ymd)) return null;
  return rows.find(row => row.event.look !== null) ?? null;
}

const plusDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** What else JIIT's calendar has on those days or up to `around` days either side. */
export function campusAround(date, around = 3) {
  const from = plusDays(date.from, -around);
  const to = plusDays(date.to, around);
  return calendarEntries().filter(e => e.start <= to && (e.end ?? e.start) >= from);
}

const plainTitle = title => title.replace(/ \(subject to.*/, '');

/**
 * Everything for the calendar page: JIIT's own entries, linked to their event
 * page where there is one, and every fest and festival JIIT's list leaves out.
 */
export function calendarWithFests() {
  const official = calendarEntries().map(e => {
    const event = EVENTS.find(x => x.name === plainTitle(e.title));
    return event ? { ...e, href: `/events/${event.slug}` } : e;
  });
  const first = official[0].start;
  const extra = EVENTS.flatMap(event => {
    const dates = event.annual
      ? ['2026', '2027'].map(y => ({ from: `${y}-${event.annual.from}`, to: `${y}-${event.annual.to}` }))
      : event.dates;
    const href = `/events/${event.slug}`;
    return dates
      .filter(d => d.from >= first && !official.some(e => e.href === href && e.start <= d.to && (e.end ?? e.start) >= d.from))
      .map(d => ({
        start: d.from, ...(d.to !== d.from && { end: d.to }), title: event.name, href,
        kind: event.kind === 'campus' ? 'event' : 'festival',
        term: d.from < '2027-01-04' || d.from >= '2027-07-27' ? 'ODD' : 'EVEN',
      }));
  });
  return [...official, ...extra].sort((a, b) => a.start.localeCompare(b.start));
}

/** An all-day calendar file for one event. */
export function eventIcs(event, date) {
  const text = value => value.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const compact = ymd => ymd.replace(/-/g, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JIIT Toppers//Events//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${event.slug}-${compact(date.from)}@jiit-toppers.app`, `DTSTAMP:${compact(date.from)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(date.from)}`, `DTEND;VALUE=DATE:${compact(plusDays(date.to, 1))}`,
    `SUMMARY:${text(event.name)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
