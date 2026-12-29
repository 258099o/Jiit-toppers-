/** Form definitions for admin-published content. Mirrors ADMIN_CONTENT_SCHEMAS in lib/validation/platform.mjs. */
export type AdminField = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'url' | 'date' | 'datetime' | 'select' | 'number';
  required?: boolean;
  options?: { value: string; label: string }[];
  help?: string;
  max?: number;
};

export type ContentKind = 'announcements' | 'events' | 'clubs' | 'opportunities' | 'exams';

const status: AdminField = { name: 'status', label: 'Status', type: 'select', options: [{ value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Draft (hidden)' }, { value: 'ARCHIVED', label: 'Archived' }] };
const trust = (fallback: 'OFFICIAL' | 'VERIFIED'): AdminField => ({
  name: 'trust', label: 'Trust level', type: 'select', help: fallback === 'OFFICIAL' ? 'Official = published by JIIT itself.' : 'Verified = checked against a primary source.',
  options: [{ value: 'OFFICIAL', label: 'Official JIIT' }, { value: 'VERIFIED', label: 'Verified' }, { value: 'COMMUNITY', label: 'Community' }],
});

export const CONTENT_KINDS: Record<ContentKind, { label: string; singular: string; titleField: string; defaults: Record<string, string>; fields: AdminField[] }> = {
  announcements: {
    label: 'Announcements', singular: 'announcement', titleField: 'title', defaults: { trust: 'OFFICIAL', status: 'PUBLISHED' },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 160 },
      { name: 'content', label: 'Content', type: 'textarea', required: true, max: 8000 },
      { name: 'subjectLabel', label: 'Subject', type: 'text', max: 120, help: 'For one subject only, such as a moved class: its name, code or initials. Leave empty for everyone.' },
      { name: 'sourceUrl', label: 'Source link', type: 'url', help: 'Link to the original notice. Strongly recommended.' },
      trust('OFFICIAL'), status,
    ],
  },
  events: {
    label: 'Events', singular: 'event', titleField: 'title', defaults: { trust: 'VERIFIED', status: 'PUBLISHED' },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 160 },
      { name: 'category', label: 'Category', type: 'text', max: 40, help: 'e.g. Tech, Cultural, Sports' },
      { name: 'startsAt', label: 'Starts', type: 'datetime', required: true },
      { name: 'endsAt', label: 'Ends', type: 'datetime' },
      { name: 'venue', label: 'Venue', type: 'text', max: 160 },
      { name: 'description', label: 'Description', type: 'textarea', max: 4000 },
      { name: 'sourceUrl', label: 'Source link', type: 'url' },
      trust('VERIFIED'), status,
    ],
  },
  clubs: {
    label: 'Clubs', singular: 'club', titleField: 'name', defaults: { trust: 'VERIFIED', status: 'PUBLISHED' },
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 100 },
      { name: 'category', label: 'Category', type: 'text', required: true, max: 40 },
      { name: 'description', label: 'Description', type: 'textarea', required: true, max: 2000 },
      { name: 'websiteUrl', label: 'Website', type: 'url' },
      { name: 'instagramUrl', label: 'Instagram', type: 'url' },
      { name: 'sourceUrl', label: 'Source link', type: 'url' },
      trust('VERIFIED'), status,
    ],
  },
  opportunities: {
    label: 'Opportunities', singular: 'opportunity', titleField: 'title', defaults: { kind: 'INTERNSHIP', trust: 'VERIFIED', status: 'PUBLISHED' },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 160 },
      { name: 'company', label: 'Company', type: 'text', required: true, max: 100 },
      { name: 'kind', label: 'Type', type: 'select', options: [{ value: 'INTERNSHIP', label: 'Internship' }, { value: 'FULL_TIME', label: 'Full-time' }, { value: 'CAREER_ANNOUNCEMENT', label: 'Career announcement' }] },
      { name: 'deadline', label: 'Deadline', type: 'date' },
      { name: 'location', label: 'Location', type: 'text', max: 120 },
      { name: 'applyUrl', label: 'Apply link', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea', max: 4000 },
      { name: 'eligibility', label: 'Eligibility', type: 'textarea', max: 1000 },
      { name: 'sourceLabel', label: 'Source name', type: 'text', required: true, max: 120, help: 'Where this was announced, e.g. “JIIT T&P notice”.' },
      { name: 'sourceUrl', label: 'Source link', type: 'url', required: true, help: 'Required: no source, no listing.' },
      trust('VERIFIED'), status,
    ],
  },
  exams: {
    label: 'Exams', singular: 'exam', titleField: 'title', defaults: { type: 'T1', trust: 'OFFICIAL', status: 'PUBLISHED' },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 160 },
      { name: 'type', label: 'Exam type', type: 'select', options: ['T1', 'T2', 'T3', 'MIDTERM', 'END_SEM', 'QUIZ', 'LAB', 'OTHER'].map(value => ({ value, label: value.replace('_', ' ') })) },
      { name: 'subjectLabel', label: 'Subject', type: 'text', max: 120 },
      { name: 'semester', label: 'Semester', type: 'number', help: 'Leave empty for all semesters.' },
      { name: 'startsAt', label: 'Starts', type: 'datetime', required: true },
      { name: 'endsAt', label: 'Ends', type: 'datetime' },
      { name: 'room', label: 'Room', type: 'text', max: 80 },
      { name: 'syllabus', label: 'Syllabus', type: 'textarea', max: 4000 },
      { name: 'sourceUrl', label: 'Source link', type: 'url' },
      trust('OFFICIAL'), status,
    ],
  },
};
