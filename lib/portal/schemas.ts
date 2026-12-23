import { z } from 'zod';

const id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._:@\-/ ]+$/, 'Unexpected characters');

export const portalContextSchema = z.object({
  token: z.string().min(20).max(4_000).regex(/^[A-Za-z0-9._\-]+$/),
  instituteId: id,
  memberId: id,
  clientId: id,
  memberType: z.string().trim().min(1).max(8),
  name: z.string().trim().max(120),
  enrollmentNo: z.string().trim().max(32),
  username: z.string().trim().max(64).optional(),
  tokenDate: z.string().trim().max(120).optional(),
}).strict();

const semester = z.object({ id, code: z.string().trim().min(1).max(64) }).strict();

export const portalDataSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('renew'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('attendance-meta'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('attendance'), ctx: portalContextSchema, semester, styNumber: z.string().trim().max(8) }).strict(),
  z.object({ op: z.literal('exam-semesters'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('exam-events'), ctx: portalContextSchema, registrationId: id }).strict(),
  z.object({ op: z.literal('exam-schedule'), ctx: portalContextSchema, registrationId: id, examEventId: id }).strict(),
  z.object({ op: z.literal('grades'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('registrations'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('subject-faculties'), ctx: portalContextSchema, registrationId: id }).strict(),
  z.object({ op: z.literal('grade-card-semesters'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('grade-card'), ctx: portalContextSchema, registrationId: id }).strict(),
  z.object({ op: z.literal('fees'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('hostel'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('marks-semesters'), ctx: portalContextSchema }).strict(),
  z.object({ op: z.literal('marks'), ctx: portalContextSchema, registrationId: id }).strict(),
]);
