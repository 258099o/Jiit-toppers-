export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://jiit-toppers.vercel.app').replace(/\/+$/, '');

export const OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'JIIT Toppers — Attendance, timetable, mess menu, exams, placements & hackathons for JIIT Noida',
};

/** Pages anyone can open, in the order search engines should value them. Personal pages are left out. */
export const PUBLIC_PAGES = [
  { path: '/', title: 'Home', summary: 'Daily student launcher, Topper assistant, today schedule and quick actions.', priority: 1, changeFrequency: 'daily' },
  { path: '/timetable', title: 'Timetable', summary: 'Weekly class timetable builder, CSV import, .ics export, and leave/skip planner.', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/mess', title: 'Mess Menu', summary: 'Today and weekly JIIT hostel breakfast, lunch, snacks and dinner menus.', priority: 0.9, changeFrequency: 'daily' },
  { path: '/exams', title: 'Exams', summary: 'JIIT exam countdowns, schedule planner, flashcards, quiz and focus timer.', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/academics', title: 'Academics', summary: 'JIIT 10-point SGPA/CGPA calculators, attendance 75% planner, and grade predictor.', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/vault', title: 'Study Vault', summary: 'Semester-wise notes, lab files, previous-year question papers (PYQs), and tracker.', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/papers', title: 'Past Papers', summary: 'Previous-year question papers (PYQs) by subject, semester, year and exam.', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/rooms', title: 'Free Rooms & Teachers', summary: 'Empty classrooms right now and teacher cabin/schedule finder across Sector 62 and 128.', priority: 0.8, changeFrequency: 'daily' },
  { path: '/calendar', title: 'Academic Calendar', summary: 'JIIT academic calendar dates, holidays, breaks, and exam periods.', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/campus', title: 'Campus', summary: 'JIIT Noida announcements, campus events, student clubs, and placement overview.', priority: 0.7, changeFrequency: 'daily' },
  { path: '/events', title: 'Fests and Festivals', summary: 'A page for every festival and JIIT campus fest: dates, countdowns, what it is about and what JIIT\'s calendar says.', priority: 0.7, changeFrequency: 'daily' },
  { path: '/placements', title: 'Placements', summary: 'Live JIIT Training & Placement batch statistics, package tiers, NIRF trends, and interview experiences.', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/careers', title: 'Careers', summary: 'Placement tracker, private job applications, resumes, and interview preparation.', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/hackathons', title: 'Hackathons', summary: 'Upcoming hackathons auto-synced from Devfolio & Unstop and JIIT student submissions.', priority: 0.7, changeFrequency: 'daily' },
  { path: '/community', title: 'Community', summary: 'Student Q&A, project team finder, and campus discussions.', priority: 0.6, changeFrequency: 'daily' },
  { path: '/classroom', title: 'Google Classroom Sync', summary: 'Upcoming Google Classroom assignments and deadlines.', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/changelog', title: "What's New", summary: 'Recent updates, fixes, and Android app releases.', priority: 0.4, changeFrequency: 'weekly' },
  { path: '/status', title: 'Service Status', summary: 'Live operational status of database, auth, JIIT portal relay, AI, and weather.', priority: 0.4, changeFrequency: 'daily' },
  { path: '/contact', title: 'Contact', summary: 'Maintainer links, team credits, and bug/feature feedback channels.', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/privacy', title: 'Privacy Policy', summary: 'How JIIT Toppers handles browser-local portal sessions, synced data, and deletion.', priority: 0.3, changeFrequency: 'monthly' },
];

/** Concise llmstxt.org-compliant directory for LLM crawlers and AI search engines. */
export function buildLlmsTxt(baseUrl = SITE_URL) {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const dailyPaths = new Set(['/', '/timetable', '/mess', '/exams', '/academics', '/vault', '/papers', '/rooms', '/calendar']);
  const campusPaths = new Set(['/campus', '/events', '/placements', '/careers', '/hackathons', '/community', '/classroom']);

  const formatLinks = (items) =>
    items.map(p => `- [${p.title}](${cleanUrl}${p.path === '/' ? '' : p.path}): ${p.summary}`).join('\n');

  const daily = PUBLIC_PAGES.filter(p => dailyPaths.has(p.path));
  const campus = PUBLIC_PAGES.filter(p => campusPaths.has(p.path));
  const docs = PUBLIC_PAGES.filter(p => !dailyPaths.has(p.path) && !campusPaths.has(p.path));

  return [
    '# JIIT Toppers',
    '',
    '> Independent student-built academic workspace for Jaypee Institute of Information Technology (JIIT Noida — Sector 62 & Sector 128). Provides timetable tools, 75% attendance and SGPA/CGPA calculators, JIIT mess menus, exam schedules, Study Vault PYQs, live JIIT placement statistics, and auto-synced hackathons.',
    '',
    'Not an official JIIT university portal. Official notices, placements, and academic portal sessions always link back to primary university sources.',
    '',
    '## Daily Student Tools',
    formatLinks(daily),
    '',
    '## Campus, Placements & Hackathons',
    formatLinks(campus),
    '',
    '## Info, Status & Policies',
    formatLinks(docs),
    `- [Full LLM Context](${cleanUrl}/llms-full.txt): Detailed overview of JIIT Toppers features, calculations, data sources, and public APIs.`,
    `- [XML Sitemap](${cleanUrl}/sitemap.xml): Machine-readable index of all public pages.`,
    '',
  ].join('\n');
}

/** Extended llmstxt.org summary for deeper indexing by AI assistants. */
export function buildLlmsFullTxt(baseUrl = SITE_URL) {
  return [
    buildLlmsTxt(baseUrl).trimEnd(),
    '',
    '## Platform Capabilities & Technical Notes',
    '- **Campuses Covered:** JIIT Sector 62 and JIIT Sector 128 (Noida, Uttar Pradesh, India).',
    '- **Attendance & Leave Planner:** Calculates exact classes required to reach 75% (or custom target %) and how many upcoming classes can be missed safely.',
    '- **SGPA / CGPA Calculators:** Credit-weighted using the official 10-point JIIT grading scale, plus semester CSV import and CGPA target prediction.',
    '- **Placements Analytics:** Combines live JIIT Training & Placement disclosures (Graduating Batch 2027 & 2026 highest, average, median, offer tiers) with historical NIRF placement rates.',
    '- **Hackathons Discovery:** Auto-syncs upcoming hackathons from Devfolio and Unstop, classifies level (College / Corporate / National / Regional) and scope (Near College NCR / Online / Other City), accepts moderated student requests with contributor attribution, and auto-expires completed events.',
    "- **My JIIT Privacy Architecture:** Student portal credentials never touch JIIT Toppers servers; students sign in on JIIT's own Google-backed portal and hand off a read-only session to `/portal`.",
    '- **Android App:** Distributed directly via `/downloads/jiit-toppers.apk` as a Trusted Web Activity (TWA) backed by `/.well-known/assetlinks.json`.',
    '',
  ].join('\n');
}
