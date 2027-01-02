/**
 * Browser-saved tool data that follows a signed-in student to every device.
 * `personal` items are removed from a browser when its student signs out, so
 * the next person on a shared computer starts clean (their copy stays in the
 * account). Never list secrets or portal sessions here.
 */
export const SYNC_ITEMS = [
  { key: 'jiit-toppers:timetable:v1', label: 'Timetable', personal: true },
  { key: 'jiit-toppers:master-timetable-page:v1', label: 'Official timetable selection', personal: true },
  { key: 'jiit-toppers:previous-timetable:v1', label: 'Previous timetable backup', personal: true },
  { key: 'jiit-toppers:timetable-history:v1', label: 'Timetable replacement history', personal: true },
  { key: 'jiit-toppers:class-changes:v1', label: 'Class changes on single dates', personal: true },
  { key: 'jiit-toppers:exam-events:v1', label: 'Exam planner', personal: true, event: 'jiit-toppers:exam-events-changed' },
  { key: 'jiit-toppers:study-tasks:v1', label: 'Study tasks and revision plan', personal: true, event: 'jiit-toppers:study-tasks-changed' },
  { key: 'jiit-toppers:pyq-study-vault:v1', label: 'PYQ tracker', personal: true },
  { key: 'jiit-toppers:cgpa-planner:v1', label: 'CGPA predictor', personal: true },
  { key: 'jiit-toppers:attendance-history:v1', label: 'Attendance history', personal: true },
  { key: 'jiit-toppers:jiit-record:v1', label: 'Your JIIT portal data (attendance, exams, marks, results)', personal: true, event: 'jiit-toppers:jiit-record-changed' },
  { key: 'jiit-toppers:study-log:v1', label: 'Study time log', personal: true },
  { key: 'jiit-toppers:flashcards:v1', label: 'Flashcards', personal: true },
  { key: 'jiit-toppers:exam-checklist:v1', label: 'Exam-day checklist', personal: true },
  { key: 'jiit-toppers:vault-saved:v1', label: 'Saved notes', personal: true },
  { key: 'jiit-toppers:vault-recent:v1', label: 'Notes you opened recently', personal: true },
  { key: 'jiit-toppers:vault-shelf:v1', label: 'Subjects on your shelf', personal: true },
  { key: 'jiit-toppers:vault-branch:v1', label: 'Your branch in the vault', personal: true },
  { key: 'jiit-toppers:vault-recent-subjects:v1', label: 'Subjects you opened recently', personal: true },
  { key: 'jiit-toppers:vault-done:v1', label: 'Files you have finished', personal: true },
  { key: 'jiit-toppers:mess-choice:v1', label: 'Your mess', personal: true },
  { key: 'jiit-toppers:my-mess-menu:v1', label: 'Your own mess menu', personal: true },
  { key: 'jiit-toppers:rooms-campus:v1', label: 'Your campus', personal: true },
  { key: 'jiit-toppers:rooms-share:v1', label: 'Free-rooms sharing choice', personal: true },
  { key: 'jiit-toppers:seen-results:v1', label: 'Results you have already seen', personal: true },
  { key: 'jiit-toppers:quick-setup-hidden:v1', label: 'Hidden setup checklist', personal: true },
  { key: 'jt-focus-running', label: 'Running focus timer', personal: true },
  { key: 'jiit_hackathon_hub_prefs_v1', label: 'Hackathon filters', personal: true },
  { key: 'jiit_hackathon_personal_v1', label: 'Saved hackathons', personal: true },
  { key: 'jt-theme', label: 'Theme', personal: false, event: 'jt-theme-change' },
  { key: 'jt-world', label: 'Fort world settings', personal: false, event: 'jt-world-change' },
  { key: 'jiit-toppers:pet:v1', label: 'Topper settings', personal: false },
  { key: 'jiit-toppers:festival-greeted:v1', label: 'Festival greetings already shown', personal: false },
  { key: 'jt-idle-timeout', label: 'Auto sign-out time', personal: false },
];

export const SYNC_KEYS = SYNC_ITEMS.map(item => item.key);

/** Largest value accepted per item (characters). */
export const SYNC_MAX_VALUE = 200_000;
