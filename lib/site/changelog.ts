/**
 * What changed for students, newest first. Each entry matches a shipped
 * change in the repository; keep it in plain words, not commit messages.
 */
export type ChangelogEntry = { date: string; title: string; items: string[] };

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-23',
    title: 'Skip a day safely, share timetables, save notes',
    items: [
      '“Can I skip a day?” on the timetable shows what missing a day’s classes does to each subject’s attendance.',
      'Share your timetable with your section as a link; classmates open it and import.',
      'Save notes and papers in the Study Vault and filter to just the saved ones.',
      'Set your branch and semester from the home page in two clicks.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'Exam day, quick reviews and a status page',
    items: [
      'An exam-day checklist appears two days before each exam in your planner, with a link to its papers and notes.',
      'Flashcards have a short “today’s three” round.',
      'Rate Topper’s answers with a thumbs up or down.',
      'A status page shows whether sign-in, saved data, the JIIT portal, Topper and weather are working.',
      'Send feedback or report a problem from any page.',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Install the app, attendance warnings, focus timer and flashcards',
    items: [
      'Install JIIT Toppers on your phone or laptop; pages you have opened work offline.',
      'Attendance trends per subject, and warnings on the home page before a subject drops below your target.',
      'A focus timer that logs study time per subject, and flashcards with spaced repetition.',
      'Long weekends and bridge days on the calendar.',
      'A privacy page that explains what is stored and how to delete it.',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Sign-out after inactivity, lite mode and a CGPA predictor',
    items: [
      'You are signed out after a period without activity; choose how long in Settings.',
      'Lite mode for older phones and slow connections.',
      'Google Classroom shows what is left to do.',
      'A CGPA predictor that shows the grades you need for a target.',
      'Links to other student-made JIIT tools, with credit.',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Your data on every device, and a free AI',
    items: [
      'Your timetable, planners and settings follow your account across devices.',
      'A free AI that runs on your own device, with no account needed.',
      'A contact page.',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Personal pages, Classroom and voice',
    items: [
      'Pages open on your own semester and branch after sign-in.',
      'Connect Google Classroom to see coursework and announcements.',
      'Talk to Topper out loud.',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Timetable, mess menu and the fort',
    items: [
      'Timetable and mess menu.',
      'Sign in with your college Google account.',
      'A 3D fort you explore while moving through the site, with live JIIT weather and day and night.',
      'Search across the site, and a semester-wise Study Vault.',
    ],
  },
];
