export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: 'dashboard' | 'portal' | 'timetable' | 'mess' | 'calendar' | 'academics' | 'vault' | 'exams' | 'placements' | 'careers' | 'campus' | 'community' | 'hackathons' | 'classroom' | 'rooms' | 'events';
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
  { href: '/classroom', label: 'Classroom', description: 'Assignments due & class announcements', icon: 'classroom', keywords: 'google classroom assignment homework due deadline submit turn in announcement teacher coursework', headerMore: true },
  { href: '/rooms', label: 'Free rooms', description: 'Empty classrooms now & where a teacher is', icon: 'rooms', keywords: 'free room empty classroom study space lab vacant find teacher faculty professor where is cabin', headerMore: true },
  { href: '/exams', label: 'Exams', description: 'Schedules, countdowns & revision', icon: 'exams', keywords: 'exam schedule t1 t2 t3 end sem revision calendar ics study planner tasks' },
  { href: '/hackathons', label: 'Hackathons', description: 'Verified coding events & team finder', icon: 'hackathons', keywords: 'hackathon sih coding competition team deadline icpc ncr', headerMore: true },
  { href: '/careers', label: 'Careers', description: 'Applications, resumes & prep', icon: 'careers', keywords: 'internship job application resume interview prep company', headerMore: true },
  { href: '/campus', label: 'Campus', description: 'Announcements, events, clubs & placements', icon: 'campus', keywords: 'announcement event club calendar sector 62 128 campus links placement sih ctc package nirf', headerMore: true },
  { href: '/events', label: 'Fests & festivals', description: 'A page for every festival & campus fest', icon: 'events', keywords: 'event fest festival impressions converge cyber srishti jyc ebullience farewell alumni diwali holi eid lohri christmas new year navratri', headerMore: true },
  { href: '/community', label: 'Community', description: 'Questions, discussions & projects', icon: 'community', keywords: 'discussion question answer forum project collaboration team', headerMore: true },
];

export const dashboardNav: NavItem = {
  href: '/dashboard',
  label: 'Dashboard',
  description: 'Your personalised overview',
  icon: 'dashboard',
  keywords: 'home overview dashboard today',
};

/** Part of the Study Vault with its own address: in the menus, but not a stop of its own on the walk between sections. */
export const papersNav: NavItem = { href: '/papers', label: 'Past papers', description: 'PYQs by subject, semester & year', icon: 'vault', keywords: 'pyq past previous year question papers t1 t2 t3 end sem' };

export type QuickAction = { label: string; href: string; hint: string; keywords: string };

export const quickActions: QuickAction[] = [
  { label: 'What assignments are due?', href: '/classroom', hint: 'Classroom', keywords: 'classroom assignment homework due deadline pending' },
  { label: 'Check my live attendance', href: '/portal', hint: 'My JIIT', keywords: 'attendance live portal webkiosk bunk' },
  { label: 'What class do I have next?', href: '/timetable', hint: 'Timetable', keywords: 'timetable next class room today schedule' },
  { label: 'What\'s in the mess today?', href: '/mess', hint: 'Mess menu', keywords: 'mess menu food lunch dinner today' },
  { label: 'Placements, packages & NIRF stats', href: '/campus?tab=placements', hint: 'Campus', keywords: 'placement placements package ctc average median company offer nirf batch' },
  { label: 'When is the next holiday?', href: '/calendar', hint: 'Calendar', keywords: 'holiday break vacation calendar diwali holi when' },
  { label: 'Calculate SGPA', href: '/academics?tab=calculators', hint: 'Academics', keywords: 'sgpa gpa calculator semester' },
  { label: 'JIIT library (LRC)', href: 'https://lp.jiit.ac.in/lrcjiit/', hint: 'Official', keywords: 'library lrc books catalogue' },
  { label: 'Predict my CGPA', href: '/academics?tab=forecast', hint: 'Academics', keywords: 'cgpa predict predictor forecast target final grade expected sgpa' },
  { label: 'Find a free room', href: '/rooms', hint: 'Free rooms', keywords: 'free empty room classroom study vacant now' },
  { label: 'Where is my teacher?', href: '/rooms?tab=teachers', hint: 'Free rooms', keywords: 'teacher faculty professor where find room cabin class now' },
  { label: 'Plan a leave (going home?)', href: '/timetable#leave', hint: 'Timetable', keywords: 'leave going home trip vacation away week attendance miss classes plan holiday' },
  { label: 'Quiz me from my notes', href: '/exams?tab=study#quiz-title', hint: 'Exams', keywords: 'quiz test me notes practice questions mcq revise flashcards self test' },
  { label: 'My week (summary)', href: '/dashboard#week', hint: 'Dashboard', keywords: 'week weekly summary recap review next week this week attendance tasks exams' },
  { label: 'Can I skip Friday?', href: '/timetable#leave', hint: 'Timetable', keywords: 'skip bunk day friday monday miss classes safe attendance leave' },
  { label: 'Plan attendance to 75%', href: '/academics?tab=calculators', hint: 'Academics', keywords: 'attendance 75 bunk skip classes' },
  { label: 'Find past papers (PYQs)', href: '/papers', hint: 'Past papers', keywords: 'pyq pyqs past previous year question papers t1 t2 t3 end sem download' },
  { label: 'Share notes or papers', href: '/vault?tab=submit', hint: 'Study Vault', keywords: 'upload share submit notes drive pyq credit' },
  { label: 'Focus mode: hide the fort and Topper', href: 'jt:calm', hint: 'F', keywords: 'focus mode calm distraction hide world fort background study quiet' },
  { label: 'Reading mode: larger text', href: 'jt:reading', hint: 'R', keywords: 'reading mode large text font size accessibility' },
  { label: 'Keyboard shortcuts', href: 'jt:shortcuts', hint: '?', keywords: 'keyboard shortcuts keys hotkeys' },
  { label: 'Service status', href: '/status', hint: 'Status', keywords: 'status down working outage portal database' },
  { label: "What's new", href: '/changelog', hint: 'Changelog', keywords: 'changelog new updates release features' },
  { label: 'Account settings', href: '/settings', hint: 'Account', keywords: 'settings theme notifications export delete session sync free ai' },
  { label: 'Contact the builder', href: '/contact', hint: 'Contact', keywords: 'contact email github linkedin portfolio bug feedback feature kaustubh' },
];

export const legacyHashRoutes: Record<string, string> = {
  academics: '/academics',
  resources: '/vault',
  exams: '/exams',
  placements: '/campus?tab=placements',
  campus: '/campus',
  community: '/community',
  hackathons: '/hackathons',
};

/** How the header groups the sections: a few labelled menus instead of a long row. */
export type NavGroup = { id: string; label: string; hint: string; items: NavItem[] };
const pick = (...hrefs: string[]) => hrefs.flatMap(href => primaryNav.filter(item => item.href === href));
export const navGroups: NavGroup[] = [
  { id: 'jiit', label: 'My JIIT', hint: 'Your college day', items: pick('/portal', '/timetable', '/classroom') },
  { id: 'study', label: 'Study', hint: 'Grades, exams, notes & hackathons', items: [...pick('/academics', '/exams', '/vault'), papersNav, ...pick('/rooms', '/hackathons')] },
  { id: 'campus', label: 'Campus', hint: 'Food, dates, placements & careers', items: pick('/mess', '/calendar', '/events', '/campus', '/careers', '/community') },
];
