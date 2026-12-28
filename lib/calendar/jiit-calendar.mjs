/**
 * JIIT Noida academic calendar 2026-27, transcribed from the official institute PDF
 * revised 01 Dec 2026. Covers Remaining Odd Sem (Dec 2026), Even Semester (Jan-Jun 2027),
 * Summer Semester (Jun-Jul 2027), and official Holidays & Student Vacations.
 */
export const JIIT_CALENDAR_SOURCE = {
  label: 'JIIT Noida Academic Calendar 2026-27 (01 Dec 2026)',
  url: 'https://www.jiit.ac.in/uploads/AC_2026_27_7b8f3800d5.pdf',
  page: 'https://www.jiit.ac.in/academics/academic-calendars',
  checked: '2026-12-27',
};

/** @typedef {'classes'|'exam'|'break'|'holiday'|'deadline'|'event'|'results'} EventKind */

/** @type {Array<{ start: string, end?: string, title: string, kind: EventKind, term: 'ODD'|'EVEN'|'SUMMER' }>} */
export const ACADEMIC_EVENTS = [
  // Remaining Odd semester Dec 2026 – Jan 2027 wrap-up
  { start: '2026-12-01', end: '2026-12-14', title: 'End-semester examinations (odd sem)', kind: 'exam', term: 'ODD' },
  { start: '2026-12-11', title: 'Meeting of Disciplinary Committee (grade finalization)', kind: 'deadline', term: 'ODD' },
  { start: '2026-12-14', title: 'Minor project supplementary results shared by', kind: 'results', term: 'ODD' },
  { start: '2026-12-15', end: '2027-01-03', title: 'Winter vacation', kind: 'break', term: 'ODD' },
  { start: '2026-12-18', title: 'End-sem answer sheets shown (up to)', kind: 'results', term: 'ODD' },
  { start: '2026-12-19', title: 'JIIT Alumni Meet', kind: 'event', term: 'ODD' },
  { start: '2026-12-22', title: 'Provisional grades displayed (odd sem)', kind: 'results', term: 'ODD' },
  { start: '2026-12-23', title: 'Freezing of final grades (odd sem)', kind: 'deadline', term: 'ODD' },
  { start: '2026-12-24', title: 'Odd semester results published', kind: 'results', term: 'ODD' },
  { start: '2026-12-26', end: '2027-01-04', title: 'Registration for supplementary exams (odd sem)', kind: 'deadline', term: 'ODD' },

  // Even semester, Jan–Jun 2027 (Official 01 Dec 2026 PDF)
  { start: '2027-01-04', title: 'Online registration (all students) & start of classes', kind: 'classes', term: 'EVEN' },
  { start: '2027-01-05', title: 'Existing PhD scholars registration', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-05', end: '2027-01-11', title: 'Add & drop subjects (except 1st semester)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-11', title: 'Last date to register a MOOC subject on web portal', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-12', end: '2027-01-15', title: 'Supplementary examinations (odd sem)', kind: 'exam', term: 'ODD' },
  { start: '2027-01-20', title: 'Deactivation of unregistered students (except 1st sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-01-20', title: 'Supplementary IAMC meeting', kind: 'deadline', term: 'ODD' },
  { start: '2027-01-21', title: 'Supplementary exam grades frozen', kind: 'deadline', term: 'ODD' },
  { start: '2027-01-22', title: 'Supplementary exam results published', kind: 'results', term: 'ODD' },
  { start: '2027-02-05', title: 'Attendance review before Test-1', kind: 'deadline', term: 'EVEN' },
  { start: '2027-02-26', title: 'Attendance review before Mid Term exam', kind: 'deadline', term: 'EVEN' },
  { start: '2027-02-27', end: '2027-02-28', title: 'JYC Function', kind: 'event', term: 'EVEN' },
  { start: '2027-03-01', end: '2027-03-11', title: 'Mid Term examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-03-16', title: 'Mid Term answer sheets shown (latest by)', kind: 'results', term: 'EVEN' },
  { start: '2027-03-18', title: 'Mid-semester lab/minor project & seminar viva marks uploaded', kind: 'results', term: 'EVEN' },
  { start: '2027-03-19', title: 'Mid Term marks uploaded on system (latest by)', kind: 'results', term: 'EVEN' },
  { start: '2027-03-22', end: '2027-03-27', title: 'Mid-semester break (Holi)', kind: 'break', term: 'EVEN' },
  { start: '2027-03-29', title: 'Final curriculum & electives sent to Dean Academics UG', kind: 'deadline', term: 'EVEN' },
  { start: '2027-04-06', end: '2027-04-10', title: 'Make-up examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-04-07', title: 'Final curriculum sent to Registrar Office', kind: 'deadline', term: 'EVEN' },
  { start: '2027-04-12', end: '2027-04-16', title: 'Elective orientation program by departments', kind: 'event', term: 'EVEN' },
  { start: '2027-04-16', title: 'Locking of Make-up examination marks', kind: 'results', term: 'EVEN' },
  { start: '2027-04-21', end: '2027-04-24', title: 'Pre-registration by students via web portal', kind: 'deadline', term: 'EVEN' },
  { start: '2027-04-24', title: 'Summer semester notice released', kind: 'event', term: 'SUMMER' },
  { start: '2027-04-27', end: '2027-05-02', title: 'Summer semester fee payment & subject registration', kind: 'deadline', term: 'SUMMER' },
  { start: '2027-05-03', title: 'Time Table Committee finalizes next-semester courses', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-04', title: 'Major & minor project allocation for next semester', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-07', title: 'Students’ feedback (online)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-08', title: 'End-sem lab & minor project seminar/viva conducted by', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-08', title: 'Farewell', kind: 'event', term: 'EVEN' },
  { start: '2027-05-10', title: 'End-sem attendance review; project reports & final viva', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-10', title: 'Display of final subject list for Summer semester', kind: 'classes', term: 'SUMMER' },
  { start: '2027-05-12', title: 'Classes to be over (even sem)', kind: 'classes', term: 'EVEN' },
  { start: '2027-05-13', title: 'Debar list displayed', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-14', end: '2027-05-26', title: 'End-semester examinations', kind: 'exam', term: 'EVEN' },
  { start: '2027-05-14', title: 'End-sem lab & minor project results uploaded by', kind: 'results', term: 'EVEN' },
  { start: '2027-05-18', title: 'Final time table for Summer semester (by)', kind: 'classes', term: 'SUMMER' },
  { start: '2027-05-25', title: 'Meeting of Disciplinary Committee (even sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-27', title: 'Minor project supplementary qualification results (up to)', kind: 'results', term: 'EVEN' },
  { start: '2027-05-27', end: '2027-07-26', title: 'Summer vacation (even sem break)', kind: 'break', term: 'EVEN' },
  { start: '2027-05-28', title: 'UFM Committee meeting (End Sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-05-31', title: 'End-sem evaluated answer sheets shown', kind: 'results', term: 'EVEN' },
  { start: '2027-06-03', title: 'IAMC meeting & provisional grades display (even sem)', kind: 'results', term: 'EVEN' },
  { start: '2027-06-04', title: 'Freezing of grades / submission to Registrar', kind: 'deadline', term: 'EVEN' },
  { start: '2027-06-05', title: 'Publishing of even semester results', kind: 'results', term: 'EVEN' },

  // Summer semester 2027 (07 Jun – 23 Jul 2027) & Supplementary
  { start: '2027-06-05', end: '2027-06-07', title: 'Re-opening of registration for Summer semester (backlog)', kind: 'deadline', term: 'SUMMER' },
  { start: '2027-06-07', title: 'Summer semester classes begin', kind: 'classes', term: 'SUMMER' },
  { start: '2027-06-07', end: '2027-06-09', title: 'Registration for supplementary exams (even sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-06-12', end: '2027-06-15', title: 'Supplementary examinations (even sem)', kind: 'exam', term: 'EVEN' },
  { start: '2027-06-22', title: 'Supplementary IAMC meeting (even sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-06-23', title: 'Supplementary exam grades frozen (even sem)', kind: 'deadline', term: 'EVEN' },
  { start: '2027-06-23', end: '2027-06-25', title: 'Mid Term exam — Summer semester', kind: 'exam', term: 'SUMMER' },
  { start: '2027-06-24', title: 'Supplementary exam results published (even sem)', kind: 'results', term: 'EVEN' },
  { start: '2027-07-15', end: '2027-07-17', title: 'End Term exam — Summer semester', kind: 'exam', term: 'SUMMER' },
  { start: '2027-07-21', title: 'Showing of answer scripts (Summer semester)', kind: 'results', term: 'SUMMER' },
  { start: '2027-07-22', title: 'Summer semester IAMC meeting', kind: 'deadline', term: 'SUMMER' },
  { start: '2027-07-23', title: 'Summer semester grades frozen', kind: 'deadline', term: 'SUMMER' },
  { start: '2027-07-24', title: 'Summer semester results published', kind: 'results', term: 'SUMMER' },
  { start: '2027-07-27', title: 'Progression of 1st year into 2nd year & registration', kind: 'deadline', term: 'ODD' },
  { start: '2027-07-28', title: 'Commencement of Next Semester (2027-28)', kind: 'classes', term: 'ODD' },
];

/** Holidays from the official 01 Dec 2026 PDF ("List of holidays, academic year 2026-27"). */
export const JIIT_HOLIDAYS = [
  { start: '2026-12-25', title: 'Christmas' },
  { start: '2027-01-26', title: 'Republic Day' },
  { start: '2027-03-06', title: 'Maha Shivratri' },
  { start: '2027-03-09', title: 'Eid-ul-Fitr (subject to visibility of moon)' },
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
