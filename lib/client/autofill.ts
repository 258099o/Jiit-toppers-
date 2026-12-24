'use client';

import { request } from '@/lib/client/request';

const DONE_KEY = 'jiit-toppers:autofill-sent:v1';

/**
 * Sends details the browser already knows (portal name, current semester) to
 * fill empty profile fields. Each value is sent once per tab; the server
 * ignores fields the student has already set. Resolves to the fields filled.
 */
export async function autofillProfile(fields: { name?: string; currentSemester?: number }): Promise<string[]> {
  const signature = JSON.stringify(fields);
  try {
    const sent: string[] = JSON.parse(window.sessionStorage.getItem(DONE_KEY) ?? '[]');
    if (sent.includes(signature)) return [];
    window.sessionStorage.setItem(DONE_KEY, JSON.stringify([...sent, signature].slice(-10)));
  } catch { /* storage blocked: send anyway, the server keeps it safe */ }
  const result = await request<{ filled: string[] }>('/api/me/autofill', { method: 'POST', body: fields });
  return result.ok ? result.data.filled : [];
}

export function describeFilled(filled: string[]) {
  const parts = filled.map(field => (field === 'name' ? 'your name' : field === 'currentSemester' ? 'your semester' : null)).filter(Boolean);
  return parts.length ? `Added ${parts.join(' and ')} to your profile from the JIIT portal.` : '';
}
