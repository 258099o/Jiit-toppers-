import { z } from 'zod';

const id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._:@\-/ ]+$/, 'Unexpected characters');

export const portalLoginSchema = z.object({
  enrollment: z.string().trim().min(3, 'Enter your enrollment number').max(32).regex(/^[A-Za-z0-9]+$/, 'Use letters and digits only'),
  password: z.string().min(1, 'Enter your portal password').max(128),
  captcha: z.string().trim().min(1, 'Type the characters shown').max(12),
  hidden: z.string().min(1).max(256),
}).strict();

export const portalContextSchema = z.object({
  token: z.string().min(20).max(4_000).regex(/^[A-Za-z0-9._\-]+$/),
  instituteId: id,
  memberId: id,
  clientId: id,
  memberType: z.string().trim().min(1).max(8),
  name: z.string().trim().max(120),
  enrollmentNo: z.string().trim().max(32),
}).strict();

const semester = z.object({ id, code: z.string().trim().min(1).max(64) }).strict();

export const portalDataSchema = z.discriminatedUnion('op', [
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
]);
