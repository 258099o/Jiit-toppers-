/**
 * Open-source and student-made JIIT tools we credit and link to. Links only:
 * nothing here is copied, mirrored or run by JIIT Toppers. Every URL was
 * checked to load when it was added (December 2026).
 */
export type StudentToolTopic = 'study' | 'timetable' | 'portal' | 'campus' | 'community';
export type StudentTool = { name: string; by: string; what: string; href: string; kind: 'Website' | 'Source code'; topics: StudentToolTopic[]; signIn?: boolean };

export const STUDENT_TOOLS: StudentTool[] = [
  { name: 'PYQJIIT', by: 'rushilk', what: 'Search JIIT previous-year papers by subject and exam.', href: 'https://pyqjiit.rushilk.dev/', kind: 'Website', topics: ['study'] },
  { name: 'JIIT Question Papers', by: 'TheHimanshuDixit', what: 'A GitHub archive of JIIT question papers, organised by semester.', href: 'https://github.com/TheHimanshuDixit/JIIT-Question-Papers', kind: 'Source code', topics: ['study'] },
  { name: 'JIIT time table website', by: 'tashifkhan', what: 'Builds your personal timetable from the official one, with calendar export.', href: 'https://github.com/tashifkhan/JIIT-time-table-website', kind: 'Source code', topics: ['timetable'] },
  { name: 'JIIT academic calendar', by: 'tashifkhan', what: 'The official academic calendar turned into structured data.', href: 'https://github.com/tashifkhan/JIIT-Academic-Calender', kind: 'Source code', topics: ['timetable'] },
  { name: 'JPortal', by: 'codeblech', what: 'An installable app for the JIIT web portal: attendance, marks and exam schedule.', href: 'https://github.com/codeblech/jportal', kind: 'Source code', topics: ['portal'], signIn: true },
  { name: 'pyjiit', by: 'codelif', what: 'A Python library for developers working with the JIIT web portal.', href: 'https://github.com/codelif/pyjiit', kind: 'Source code', topics: ['portal'] },
  { name: 'JIIT campus updates', by: 'tashifkhan', what: 'Collects placement and campus notices in one place.', href: 'https://github.com/tashifkhan/JIIT-campus-updates', kind: 'Source code', topics: ['campus'] },
  { name: 'JIIT CabTrails', by: 'tashifkhan', what: 'Share cabs between the Sector 62 and Sector 128 campuses.', href: 'https://github.com/tashifkhan/JIIT-CabTrails', kind: 'Source code', topics: ['campus', 'community'] },
  { name: 'JIIT Hub', by: 'tanny99', what: 'A community app for JIIT students to share projects and talk.', href: 'https://github.com/tanny99/jiit_hub', kind: 'Source code', topics: ['community'] },
  { name: 'JMoC website', by: 'JIITODC', what: 'JIIT Month of Code, the open-source event run by JIIT ODC.', href: 'https://github.com/JIITODC/JMoC-website', kind: 'Source code', topics: ['community'] },
];

export function studentTools(topic?: StudentToolTopic) {
  return topic ? STUDENT_TOOLS.filter(tool => tool.topics.includes(topic)) : STUDENT_TOOLS;
}
