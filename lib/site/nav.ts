export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: 'dashboard' | 'portal' | 'timetable' | 'mess' | 'calendar' | 'academics' | 'vault' | 'exams' | 'careers' | 'campus' | 'community' | 'hackathons';
  keywords: string;
  /** Hidden from the desktop header bar (still in the drawer, footer and search). */
  headerHidden?: boolean;
  /** Shown under "More" in the desktop header instead of in the bar. */
  headerMore?: boolean;
};

/** Primary destinations. Order drives the header, drawer, footer and command palette. */
export const primaryNav: NavItem[] = [
  { href: '/portal', label: 'My JIIT', description: 'Live attendance, datesheet & results', icon: 'portal', keywords: 'portal webkiosk jiit login attendance live sync datesheet results sgpa cgpa connect' },
  { href: '/timetable', label: 'Timetable', description: 'Your week, today\'s classes & what\'s next', icon: 'timetable', keywords: 'timetable schedule class lecture tutorial lab room today week next ics calendar' },
  { href: '/mess', label: 'Mess menu', description: 'Today\'s meals & the week\'s menu', icon: 'mess', keywords: 'mess menu food breakfast lunch snacks dinner hostel canteen meal' },
  { href: '/calendar', label: 'Calendar', description: 'JIIT academic calendar & holidays', icon: 'calendar', keywords: 'calendar academic holiday holidays break vacation diwali holi t1 t2 end sem exam dates results registration', headerMore: true },
  { href: '/academics', label: 'Academics', description: 'Grades, attendance, SGPA & CGPA', icon: 'academics', keywords: 'grades gpa sgpa cgpa attendance credits subjects semester forecast calculator csv import' },
  { href: '/vault', label: 'Study Vault', description: 'Notes, PYQs & shared resources', icon: 'vault', keywords: 'notes pyq papers resources library drive tutorial lab book cheat sheet' },
  { href: '/exams', label: 'Exams', description: 'Schedules, countdowns & revision', icon: 'exams', keywords: 'exam schedule t1 t2 t3 end sem revision calendar ics study planner tasks' },
  { href: '/careers', label: 'Careers', description: 'Placements, applications & prep', icon: 'careers', keywords: 'placement internship job application resume interview prep company', headerMore: true },
  { href: '/campus', label: 'Campus', description: 'Announcements, events & clubs', icon: 'campus', keywords: 'announcement event club calendar sector 62 128 campus links utilities', headerMore: true },
  { href: '/community', label: 'Community', description: 'Questions, discussions & projects', icon: 'community', keywords: 'discussion question answer forum project collaboration team', headerMore: true },
  { href: '/hackathons', label: 'Hackathons', description: 'Verified hackathons & calendars', icon: 'hackathons', keywords: 'hackathon sih coding competition team event', headerMore: true },
];

export const dashboardNav: NavItem = {
  href: '/dashboard',
  label: 'Dashboard',
  description: 'Your personalised overview',
  icon: 'dashboard',
  keywords: 'home overview dashboard today',
};

export type QuickAction = { label: string; href: string; hint: string; keywords: string };

export const quickActions: QuickAction[] = [
  { label: 'Check my live attendance', href: '/portal', hint: 'My JIIT', keywords: 'attendance live portal webkiosk bunk' },
  { label: 'What class do I have next?', href: '/timetable', hint: 'Timetable', keywords: 'timetable next class room today schedule' },
  { label: 'What\'s in the mess today?', href: '/mess', hint: 'Mess menu', keywords: 'mess menu food lunch dinner today' },
  { label: 'When is the next holiday?', href: '/calendar', hint: 'Calendar', keywords: 'holiday break vacation calendar diwali holi when' },
  { label: 'Calculate SGPA', href: '/academics?tab=calculators', hint: 'Academics', keywords: 'sgpa gpa calculator semester' },
  { label: 'Plan attendance to 75%', href: '/academics?tab=calculators', hint: 'Academics', keywords: 'attendance 75 bunk skip classes' },
  { label: 'Forecast my CGPA', href: '/academics?tab=forecast', hint: 'Academics', keywords: 'cgpa target forecast required' },
  { label: 'Import grades from CSV', href: '/academics?tab=records', hint: 'Academics', keywords: 'csv import grade card attendance upload' },
  { label: 'Submit a study resource', href: '/vault?tab=submit', hint: 'Study Vault', keywords: 'upload share submit notes drive' },
  { label: 'Add an exam to my planner', href: '/exams', hint: 'Exams', keywords: 'exam add schedule date' },
  { label: 'Track a job application', href: '/careers?tab=applications', hint: 'Careers', keywords: 'application track internship job' },
  { label: 'Ask the community', href: '/community/new', hint: 'Community', keywords: 'ask question post discussion' },
  { label: 'Account settings', href: '/settings', hint: 'Account', keywords: 'settings theme notifications export delete session' },
  { label: 'Export my data', href: '/settings#data', hint: 'Account', keywords: 'export download data json' },
];

export const legacyHashRoutes: Record<string, string> = {
  academics: '/academics',
  resources: '/vault',
  exams: '/exams',
  placements: '/careers',
  campus: '/campus',
  community: '/community',
  hackathons: '/hackathons',
};
