/**
 * Strict request schemas for the platform APIs. Plain ESM so the Node test
 * runner can import it directly; TypeScript infers types via `allowJs`.
 * Every object schema is `.strict()`: unknown keys (e.g. `userId`, `role`)
 * are rejected, which blocks mass-assignment of ownership or privilege fields.
 */
import { z } from 'zod';
import { ROLES } from '../auth/roles.mjs';
import { BRANCH_CODES } from '../study/branches.mjs';
import { CAMPUS_CODES } from '../study/campuses.mjs';
import { cleanBatch } from '../timetable/batch.mjs';

const trimmed = (min, max) => z.string().trim().min(min).max(max);
// Optional fields: omitted -> undefined (leave unchanged), empty or null -> null (clear).
const optionalText = (max) => z.string().trim().max(max).nullable().optional().transform(value => (value === undefined ? undefined : value || null));

/** Absolute http(s) URL only. `javascript:`, `data:` and relative URLs are rejected. */
export const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(value => {
    try {
      const url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname);
    } catch {
      return false;
    }
  }, 'Enter a full http(s) link');

export const httpsUrl = httpUrl.refine(value => value.startsWith('https://'), 'Link must use https');

const optionalUrl = z.union([httpUrl, z.literal(''), z.null()]).optional().transform(value => (value === undefined ? undefined : value || null));

/** Accepts `YYYY-MM-DD` or a full ISO timestamp and returns a Date. */
export const dateInput = z
  .string()
  .trim()
  .refine(value => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value) && !Number.isNaN(new Date(value).getTime()), 'Enter a valid date')
  .transform(value => new Date(value));

const optionalDate = z.union([dateInput, z.literal(''), z.null()]).optional().transform(value => (value === undefined ? undefined : value instanceof Date ? value : null));

/** Lowercase, hyphenated tags; deduplicated, at most five. */
export const tagList = z
  .array(z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9+#.-]{0,23}$/, 'Tags use letters, numbers and hyphens'))
  .max(5)
  .default([])
  .transform(tags => [...new Set(tags)]);

// ---------- Profile & settings ----------

export const profileUpdateSchema = z.object({
  name: trimmed(1, 80).nullable().optional(),
  bio: z.string().trim().max(280).nullable().optional(),
  admissionYear: z.number().int().min(2000).max(2100).nullable().optional(),
  currentSemester: z.number().int().min(1).max(12).nullable().optional(),
  branchCode: z.enum(BRANCH_CODES).nullable().optional(),
  campusCode: z.enum(CAMPUS_CODES).nullable().optional(),
  batch: z.string().max(12).refine(value => cleanBatch(value) !== null, 'A batch looks like B7 or A15').transform(value => cleanBatch(value)).nullable().optional(),
}).strict();

export const roleChangeSchema = z.object({ role: z.enum(ROLES) }).strict();

export const DASHBOARD_WIDGETS = /** @type {const} */ ([
  'academics',
  'attendance',
  'subjects',
  'files',
  'exams',
  'tasks',
  'applications',
  'community',
  'announcements',
  'quick-links',
]);

export const preferencesSchema = z.object({
  dashboardWidgets: z.array(z.enum(DASHBOARD_WIDGETS)).max(DASHBOARD_WIDGETS.length).transform(list => [...new Set(list)]).optional(),
  notifyReplies: z.boolean().optional(),
  notifyModeration: z.boolean().optional(),
  notifyAnnouncements: z.boolean().optional(),
}).strict();

export const deleteAccountSchema = z.object({
  confirm: z.literal('DELETE MY ACCOUNT'),
}).strict();

export const notificationsPatchSchema = z.union([
  z.object({ all: z.literal(true) }).strict(),
  z.object({ ids: z.array(z.string().min(1).max(64)).min(1).max(100) }).strict(),
]);

// ---------- Community ----------

export const DISCUSSION_CATEGORIES = /** @type {const} */ (['QUESTION', 'DISCUSSION', 'PROJECT', 'RESOURCE']);

export const discussionCreateSchema = z.object({
  title: trimmed(8, 160),
  body: trimmed(10, 10_000),
  category: z.enum(DISCUSSION_CATEGORIES),
  tags: tagList,
}).strict();

export const discussionUpdateSchema = z.object({
  title: trimmed(8, 160).optional(),
  body: trimmed(10, 10_000).optional(),
  category: z.enum(DISCUSSION_CATEGORIES).optional(),
  tags: tagList.optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'Nothing to update');

export const replyCreateSchema = z.object({
  body: trimmed(2, 6_000),
}).strict();

export const replyUpdateSchema = replyCreateSchema;

export const acceptAnswerSchema = z.object({
  replyId: z.string().regex(/^[a-z0-9]{8,40}$/i, 'Invalid id').nullable(),
}).strict();

export const reportSchema = z.object({
  reason: trimmed(5, 500),
}).strict();

const recordId = z.string().regex(/^[a-z0-9]{8,40}$/i, 'Invalid id');

export const communityReportSchema = z.object({
  targetType: z.enum(['DISCUSSION', 'REPLY']),
  targetId: recordId,
  reason: trimmed(5, 500),
}).strict();

export const moderationSchema = z.object({
  targetType: z.enum(['DISCUSSION', 'REPLY']),
  targetId: recordId,
  action: z.enum(['HIDE', 'UNHIDE']),
  reason: optionalText(300),
}).strict();

export const reportResolutionSchema = z.object({
  resolved: z.literal(true),
}).strict();

// ---------- Careers ----------

export const APPLICATION_STATUSES = /** @type {const} */ (['WISHLIST', 'APPLIED', 'ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN']);
export const JOB_KINDS = /** @type {const} */ (['INTERNSHIP', 'FULL_TIME']);

export const applicationCreateSchema = z.object({
  company: trimmed(1, 100),
  role: trimmed(1, 120),
  kind: z.enum(JOB_KINDS).default('INTERNSHIP'),
  status: z.enum(APPLICATION_STATUSES).default('APPLIED'),
  location: optionalText(100),
  url: optionalUrl,
  deadline: optionalDate,
  appliedAt: optionalDate,
  notes: optionalText(4_000),
}).strict();

export const applicationUpdateSchema = z.object({
  company: trimmed(1, 100).optional(),
  role: trimmed(1, 120).optional(),
  kind: z.enum(JOB_KINDS).optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  location: optionalText(100),
  url: optionalUrl,
  deadline: optionalDate,
  appliedAt: optionalDate,
  notes: optionalText(4_000),
}).strict();

export const resumeCreateSchema = z.object({
  title: trimmed(1, 80),
  url: httpsUrl,
  notes: optionalText(1_000),
  isPrimary: z.boolean().optional().default(false),
}).strict();

export const resumeUpdateSchema = z.object({
  title: trimmed(1, 80).optional(),
  url: httpsUrl.optional(),
  notes: optionalText(1_000),
  isPrimary: z.boolean().optional(),
}).strict();

export const experienceCreateSchema = z.object({
  company: trimmed(2, 100),
  title: trimmed(5, 160),
  role: optionalText(120),
  year: z.number().int().min(2005).max(2100).nullable().optional(),
  outcome: z.enum(['SELECTED', 'NOT_SELECTED', 'IN_PROCESS', 'DID_NOT_PROCEED']).nullable().optional(),
  content: trimmed(80, 12_000),
}).strict();

export const experienceReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  note: optionalText(300),
}).strict();

// ---------- Admin-published content ----------

const contentStatus = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const contentTrust = z.enum(['OFFICIAL', 'VERIFIED', 'COMMUNITY']);

export const announcementSchema = z.object({
  title: trimmed(4, 160),
  content: trimmed(10, 8_000),
  subjectLabel: optionalText(120),
  sourceUrl: optionalUrl,
  trust: contentTrust.default('OFFICIAL'),
  status: contentStatus.default('PUBLISHED'),
}).strict();

export const eventSchema = z.object({
  title: trimmed(4, 160),
  description: optionalText(4_000),
  category: optionalText(40),
  startsAt: dateInput,
  endsAt: optionalDate,
  venue: optionalText(160),
  sourceUrl: optionalUrl,
  trust: contentTrust.default('VERIFIED'),
  status: contentStatus.default('PUBLISHED'),
}).strict().refine(value => !value.endsAt || value.endsAt >= value.startsAt, { message: 'End must be after start', path: ['endsAt'] });

export const clubSchema = z.object({
  name: trimmed(2, 100),
  category: trimmed(2, 40),
  description: trimmed(10, 2_000),
  websiteUrl: optionalUrl,
  instagramUrl: optionalUrl,
  sourceUrl: optionalUrl,
  trust: contentTrust.default('VERIFIED'),
  status: contentStatus.default('PUBLISHED'),
}).strict();

/**
 * Opportunities must cite a source; that is what separates a verified
 * listing from a rumour. `sourceCheckedAt` is set server-side.
 */
export const opportunitySchema = z.object({
  title: trimmed(4, 160),
  company: trimmed(2, 100),
  kind: z.enum(['INTERNSHIP', 'FULL_TIME', 'CAREER_ANNOUNCEMENT']),
  description: optionalText(4_000),
  eligibility: optionalText(1_000),
  location: optionalText(120),
  deadline: optionalDate,
  applyUrl: optionalUrl,
  sourceLabel: trimmed(2, 120),
  sourceUrl: httpUrl,
  trust: contentTrust.default('VERIFIED'),
  status: contentStatus.default('PUBLISHED'),
}).strict();

export const examSchema = z.object({
  title: trimmed(2, 160),
  type: z.enum(['T1', 'T2', 'T3', 'MIDTERM', 'END_SEM', 'QUIZ', 'LAB', 'OTHER']),
  subjectLabel: optionalText(120),
  semester: z.number().int().min(1).max(12).nullable().optional(),
  startsAt: dateInput,
  endsAt: optionalDate,
  room: optionalText(80),
  syllabus: optionalText(4_000),
  sourceUrl: optionalUrl,
  trust: contentTrust.default('OFFICIAL'),
  status: contentStatus.default('PUBLISHED'),
}).strict();

export const ADMIN_CONTENT_SCHEMAS = {
  announcements: announcementSchema,
  events: eventSchema,
  clubs: clubSchema,
  opportunities: opportunitySchema,
  exams: examSchema,
};

/** Compact, user-facing list of validation issues. */
export function issuesOf(error) {
  return error.issues.slice(0, 6).map(issue => ({ path: issue.path.join('.'), message: issue.message }));
}
