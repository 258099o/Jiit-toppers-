/** What a subject page always lists, in the order a student needs it through the semester. */
export const SUBJECT_SECTIONS = ['SYLLABUS', 'NOTE', 'SLIDES', 'ASSIGNMENT', 'TUTORIAL', 'PYQ', 'IMPORTANT', 'BOOK'];

/** Each section with how many files it has. Types outside the list appear only when there are files. */
export function subjectSections(groups) {
  const count = new Map(groups.map(group => [group.kind, group.items.length]));
  const extra = groups.map(group => group.kind).filter(kind => !SUBJECT_SECTIONS.includes(kind));
  return [...SUBJECT_SECTIONS, ...extra].map(kind => ({ kind, count: count.get(kind) ?? 0 }));
}
