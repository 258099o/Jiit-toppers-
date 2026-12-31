import 'server-only';

import { cacheDelete, cacheGetJson, cacheSetJson } from '@/lib/server/cache';

const TERMS_TTL_SECONDS = 120;
const termsKey = (userId: string) => `academic:terms:v1:${userId}`;
const summaryKey = (userId: string) => `academic:summary:v1:${userId}`;

/** Reads a student's cached academic terms when Redis or process cache is warm. */
export async function getCachedAcademicTerms<T>(userId: string): Promise<T | null> {
  return cacheGetJson<T>(termsKey(userId));
}

/** Caches a student's academic terms in Redis & process memory for fast reloads. */
export async function setCachedAcademicTerms(userId: string, terms: unknown): Promise<void> {
  await cacheSetJson(termsKey(userId), terms, TERMS_TTL_SECONDS);
}

/** Invalidates all cached academic term/summary views for one student after any mutation. */
export async function forgetUserAcademics(userId: string): Promise<void> {
  await Promise.all([cacheDelete(termsKey(userId)), cacheDelete(summaryKey(userId))]);
}
