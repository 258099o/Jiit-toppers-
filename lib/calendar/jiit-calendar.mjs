/**
 * JIIT Noida academic calendar 2026-27, transcribed from the official PDF
 * published by the institute. Only student-facing rows are included; staff
 * meetings and committee deadlines are left out. Dates are India dates
 * (YYYY-MM-DD, inclusive). When JIIT publishes a new calendar, add it here.
 */
export const JIIT_CALENDAR_SOURCE = {
  label: 'JIIT Noida Academic Calendar 2026-27',
  url: 'https://www.jiit.ac.in/uploads/AC_2026_27_7b8f3800d5.pdf',
  page: 'https://www.jiit.ac.in/academics/academic-calendars',
  checked: '2026-12-22',
};

/** @typedef {'classes'|'exam'|'break'|'holiday'|'deadline'|'event'|'results'} EventKind */

/** @type {Array<{ start: string, end?: string, title: string, kind: EventKind, term: 'ODD'|'EVEN'|'SUMMER' }>} */
export const ACADEMIC_EVENTS = [
  // Odd semester, Jul-Dec 2026
  { start: '2026-07-14', title: 'Registration, 1st semester UG', kind: 'deadline', term: 'ODD' },
  { start: '2026-07-15', title: 'Induction and start of classes, UG 1st year', kind: 'classes', term: 'ODD' },
  { start: '2026-07-23', title: 'Reporting and start of classes (all other batches)', kind: 'classes', term: 'ODD' },
  { start: '2026-07-24', end: '2026-07-31', title: 'Add and drop subjects', kind: 'deadline', term: 'ODD' },
  { start: '2026-07-31', title: 'Last date to register a MOOC subject', kind: 'deadline', term: 'ODD' },
  { start: '2026-08-07', title: 'Unregistered students deactivated', kind: 'deadline', term: 'ODD' },
  { start: '2026-08-14', title: 'Ebullience, welcome for 1st year', kind: 'event', term: 'ODD' },
  { start: '2026-08-27', title: 'Attendance review before Test-1', kind: 'deadline', term: 'ODD' },
  { start: '2026-08-31', end: '2026-09-08', title: 'Test-1 examinations', kind: 'exam', term: 'ODD' },
  { start: '2026-09-15', title: 'Test-1 answer sheets shown (latest by)', kind: 'results', term: 'ODD' },
  { start: '2026-10-08', title: 'Attendance review before Test-2', kind: 'deadline', term: 'ODD' },
  { start: '2026-10-12', end: '2026-10-19', title: 'Test-2 / mid-term (1st sem) examinations', kind: 'exam', term: 'ODD' },
  { start: '2026-10-27', title: 'Test-2 answer sheets shown (latest by)', kind: 'results', term: 'ODD' },
  { start: '2026-10-28', end: '2026-10-30', title: 'Elective orientation by departments', kind: 'event', term: 'ODD' },
  { start: '2026-10-29', end: '2026-11-02', title: 'Pre-registration for next semester', kind: 'deadline', term: 'ODD' },
  { start: '2026-11-05', end: '2026-11-11', title: 'Mid-semester break (Diwali)', kind: 'break', term: 'ODD' },
  { start: '2026-11-16', end: '2026-11-19', title: 'Make-up examinations', kind: 'exam', term: 'ODD' },
  { start: '2026-11-21', title: 'Lab exams, seminars and minor project vivas done by', kind: 'deadline', term: 'ODD' },
  { start: '2026-11-21', title: 'Student feedback (online)', kind: 'deadline', term: 'ODD' },
  { start: '2026-11-23', title: 'Project reports due; final project viva', kind: 'deadline', term: 'ODD' },
  { start: '2026-11-26', title: 'End-semester attendance review', kind: 'deadline', term: 'ODD' },
  { start: '2026-11-28', title: 'Last day of classes; debar list displayed', kind: 'classes', term: 'ODD' },
  { start: '2026-12-01', end: '2026-12-14', title: 'End-semester examinations', kind: 'exam', term: 'ODD' },
  { start: '2026-12-15', end: '2027-01-03', title: 'Winter vacation', kind: 'break', term: 'ODD' },
  { start: '2026-12-18', title: 'End-sem answer sheets shown (up to)', kind: 'results', term: 'ODD' },
  { start: '2026-12-19', title: 'JIIT Alumni Meet', kind: 'event', term: 'ODD' },
  { start: '2026-12-22', title: 'Provisional grades displayed', kind: 'results', term: 'ODD' },
  { start: '2026-12-24', title: 'Odd semester results published', kind: 'results', term: 'ODD' },
  { start: '2026-12-26', end: '2027-01-04', title: 'Registration for supplementary exams', kind: 'deadline', term: 'ODD' },
  // Even semester, Jan-Jun 2027
  { start: '2027-01-04', title: 'Online registration and start of classes', kind: 'classes', term: 'EVEN' },
  { start: '2027-01-05', end: '2027-01-11', title: 'Add and drop subjects', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-11', title: 'Last date to register a MOOC subject', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-12', end: '2027-01-15', title: 'Supplementary examinations (odd sem)', kind: 'exam', term: 'EVEN' },
  { start: '2027-01-20', title: 'Unregistered students deactivated', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-22', title: 'Supplementary exam results published', kind: 'results', term: 'EVEN' },
  { start: '2027-02-05', title: 'Attendance review before Test-1', kind: 'deadline', term: 'EVEN' },
  { start: '2027-02-08', end: '2027-02-15', title: 'Test-1 examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-02-20', title: 'Test-1 answer sheets shown (latest by)', kind: 'results', term: 'EVEN' },
  { start: '2027-02-27', end: '2027-02-28', title: 'JYC function', kind: 'event', term: 'EVEN' },
  { start: '2027-03-19', end: '2027-03-25', title: 'Mid-semester break (Holi)', kind: 'break', term: 'EVEN' },
  { start: '2027-03-26', title: 'Attendance review before Test-2', kind: 'deadline', term: 'EVEN' },
  { start: '2027-03-29', end: '2027-04-05', title: 'Test-2 examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-04-10', title: 'Test-2 answer sheets shown (latest by)', kind: 'results', term: 'EVEN' },
  { start: '2027-04-22', end: '2027-04-24', title: 'Elective orientation by departments', kind: 'event', term: 'EVEN' },
  { start: '2027-04-23', end: '2027-04-26', title: 'Pre-registration for next semester', kind: 'deadline', term: 'EVEN' },
  { start: '2027-04-26', end: '2027-04-29', title: 'Make-up examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-04-27', end: '2027-05-02', title: 'Summer semester fee payment and registration', kind: 'deadline', term: 'SUMMER' },
  { start: '2027-05-07', title: 'Student feedback (online)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-08', title: 'Lab exams, seminars and minor project vivas done by', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-08', title: 'Farewell', kind: 'event', term: 'EVEN' },
  { start: '2027-05-10', title: 'Project reports due; final project viva', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-12', title: 'Last day of classes', kind: 'classes', term: 'EVEN' },
  { start: '2027-05-13', title: 'Debar list displayed', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-14', end: '2027-05-26', title: 'End-semester examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-05-27', end: '2027-07-26', title: 'Summer vacation', kind: 'break', term: 'EVEN' },
  { start: '2027-05-31', title: 'End-sem answer sheets shown', kind: 'results', term: 'EVEN' },
  { start: '2027-06-05', title: 'Even semester results published', kind: 'results', term: 'EVEN' },
  { start: '2027-06-07', end: '2027-06-09', title: 'Registration for supplementary exams', kind: 'deadline', term: 'EVEN' },
  { start: '2027-06-07', title: 'Summer semester classes begin', kind: 'classes', term: 'SUMMER' },
  { start: '2027-06-12', end: '2027-06-15', title: 'Supplementary examinations (even sem)', kind: 'exam', term: 'EVEN' },
  { start: '2027-06-23', end: '2027-06-25', title: 'Summer semester mid-term test', kind: 'exam', term: 'SUMMER' },
  { start: '2027-07-15', end: '2027-07-17', title: 'Summer semester end-term test', kind: 'exam', term: 'SUMMER' },
  { start: '2027-07-24', title: 'Summer semester results published', kind: 'results', term: 'SUMMER' },
  { start: '2027-07-27', title: 'Next semester begins', kind: 'classes', term: 'ODD' },
];

/** Holidays from the same PDF ("List of holidays, academic year 2026-27"). */
export const JIIT_HOLIDAYS = [
  { start: '2026-08-15', title: 'Independence Day' },
  { start: '2026-08-28', title: 'Raksha Bandhan' },
  { start: '2026-09-04', title: 'Janmashtami' },
  { start: '2026-10-02', title: 'Gandhi Jayanti' },
  { start: '2026-10-20', title: 'Dussehra' },
  { start: '2026-11-07', end: '2026-11-08', title: 'Deepawali' },
  { start: '2026-11-09', title: 'Govardhan Puja' },
  { start: '2026-11-24', title: 'Guru Nanak Jayanti' },
  { start: '2026-12-25', title: 'Christmas' },
  { start: '2027-01-26', title: 'Republic Day' },
  { start: '2027-03-06', title: 'Maha Shivratri' },
  { start: '2027-03-09', title: 'Eid-ul-Fitr (subject to moon sighting)' },
  { start: '2027-03-22', end: '2027-03-23', title: 'Holi' },
  { start: '2027-04-14', title: 'Ambedkar Jayanti' },
  { start: '2027-04-15', title: 'Ram Navami' },
  { start: '2027-04-19', title: 'Mahavir Jayanti' },
  { start: '2027-05-20', title: 'Buddha Purnima' },
];

/** All holidays and events as one sorted list. */
export function calendarEntries() {
  const holidays = JIIT_HOLIDAYS.map(h => ({ ...h, kind: 'holiday', term: h.start < '2027-01-01' ? 'ODD' : 'EVEN' }));
  return [...ACADEMIC_EVENTS, ...holidays].sort((a, b) => a.start.localeCompare(b.start) || (a.end ?? a.start).localeCompare(b.end ?? b.start));
}

/** Entries happening on `ymd` or later (an ongoing range counts), soonest first. */
export function upcomingEntries(ymd, limit = 8) {
  return calendarEntries().filter(e => (e.end ?? e.start) >= ymd).slice(0, limit);
}

/** Entries covering `ymd`. */
export function entriesOn(ymd) {
  return calendarEntries().filter(e => e.start <= ymd && (e.end ?? e.start) >= ymd);
}

/** Whole days from `fromYmd` to `toYmd` (both India dates). */
export function daysBetween(fromYmd, toYmd) {
  return Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86400000);
}
