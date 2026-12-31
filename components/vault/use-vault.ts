'use client';

import { useCallback } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { toDrivePreviewUrl } from '@/lib/drive-preview.mjs';
import type { VaultItem } from '@/lib/vault/query.mjs';

/** Kept on the device and synced with the account. */
export const VAULT_SAVED_KEY = 'jiit-toppers:vault-saved:v1';
export const VAULT_RECENT_KEY = 'jiit-toppers:vault-recent:v1';
const NONE: string[] = [];
const isIdList = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 500 && value.every(id => typeof id === 'string');

/** The student-uploads tab stores plain ids and "catalogue:" ids; both forms mean the same file. */
const storedId = (id: string) => (id.startsWith('s_') ? id.slice(2) : id.startsWith('p_') ? `catalogue:${id.slice(2)}` : id);
const vaultId = (id: string) => (/^[a-z]_/.test(id) ? id : id.startsWith('catalogue:') ? `p_${id.slice(10)}` : `s_${id}`);

/** Files the student saved for later. */
export function useSavedFiles() {
  const [stored, setStored] = useLocalStorageState<string[]>(VAULT_SAVED_KEY, NONE, isIdList);
  const toggle = useCallback((id: string) => {
    const key = storedId(id);
    setStored(prev => (prev.includes(key) ? prev.filter(entry => entry !== key) : [key, ...prev].slice(0, 500)));
  }, [setStored]);
  return { savedIds: stored.map(vaultId), isSaved: (id: string) => stored.includes(storedId(id)), toggle };
}

/** Files opened recently, newest first. */
export function useRecentFiles() {
  const [recentIds, setRecent] = useLocalStorageState<string[]>(VAULT_RECENT_KEY, NONE, isIdList);
  const remember = useCallback((id: string) => setRecent(prev => [id, ...prev.filter(entry => entry !== id)].slice(0, 50)), [setRecent]);
  const clear = useCallback(() => setRecent([]), [setRecent]);
  return { recentIds, remember, clear };
}

const SHELF_KEY = 'jiit-toppers:vault-shelf:v1';
const DONE_KEY = 'jiit-toppers:vault-done:v1';
/** Kept on this device only: a convenience, not something to carry around. */
const RECENT_SUBJECTS_KEY = 'jiit-toppers:vault-recent-subjects:v1';
const NOTHING_DONE: Record<string, string[]> = {};
const isDoneMap = (value: unknown): value is Record<string, string[]> => typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(isIdList);

/** Subjects the student keeps at the top of the vault. */
export function useShelf() {
  const [shelf, setShelf] = useLocalStorageState<string[]>(SHELF_KEY, NONE, isIdList);
  const toggle = useCallback((slug: string) => setShelf(prev => (prev.includes(slug) ? prev.filter(entry => entry !== slug) : [...prev, slug].slice(-24))), [setShelf]);
  return { shelf, isPinned: (slug: string) => shelf.includes(slug), toggle };
}

/** Subjects visited lately, newest first. */
export function useRecentSubjects() {
  const [recentSubjects, setRecent] = useLocalStorageState<string[]>(RECENT_SUBJECTS_KEY, NONE, isIdList);
  const visit = useCallback((slug: string) => setRecent(prev => [slug, ...prev.filter(entry => entry !== slug)].slice(0, 8)), [setRecent]);
  return { recentSubjects, visit };
}

/** Files the student has ticked off, by subject. */
export function useDoneFiles() {
  const [done, setDone] = useLocalStorageState<Record<string, string[]>>(DONE_KEY, NOTHING_DONE, isDoneMap);
  const doneIn = (slug: string) => (Object.hasOwn(done, slug) ? done[slug] : NONE);
  const toggle = useCallback((slug: string, id: string) => setDone(prev => {
    const list = Object.hasOwn(prev, slug) ? prev[slug] : NONE;
    const next = list.includes(id) ? list.filter(entry => entry !== id) : [...list, id].slice(-500);
    const { [slug]: _old, ...rest } = prev;
    return next.length ? { ...rest, [slug]: next } : rest;
  }), [setDone]);
  return { doneIn, toggle };
}

/** Counts towards "Popular this week": once per subject per visit, and without saying who. */
export function countOpen(slug: string) {
  if (!slug) return;
  try {
    const key = `jt-open:${slug}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    navigator.sendBeacon('/api/vault/opens', new Blob([JSON.stringify({ slug })], { type: 'application/json' }));
  } catch { /* Private browsing: not counted. */ }
}

export const fileSize = (bytes: number | null) => (bytes === null ? null : bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`);

/** What the browser can show in a frame here, or null when the file should open in its own tab. */
export function previewSource(item: VaultItem, drivePreview: string | null) {
  if (drivePreview) return drivePreview;
  if (!item.href.startsWith('/api/vault/files/')) return null;
  const mime = item.mime ?? '';
  if (/^image\/(png|jpeg|webp|gif)$/.test(mime) || mime === 'text/plain') return item.href;
  // Phones without a built-in PDF viewer would show an empty frame.
  const pdf = mime === 'application/pdf' || /^application\/vnd\.google-apps\.(document|spreadsheet|presentation|drawing)$/.test(mime);
  return pdf && navigator.pdfViewerEnabled ? item.href : null;
}

/** "Module 1.pdf" reads better as "Module 1", with PDF among its details. */
export function nameAndType(title: string): [name: string, type: string | null] {
  const match = /^(.+?)\.(pdf|docx?|pptx?|xlsx?|zip|txt|jpe?g|png)$/i.exec(title.trim());
  return match ? [match[1], match[2].toUpperCase()] : [title, null];
}

/** The address that shows a file inside the page, or null when it can only open in its own tab. */
export const readable = (item: VaultItem) => previewSource(item, toDrivePreviewUrl(item.href));

/** Only files another student shared can be reported here; the rest have no contributor to check. */
export const sharedByStudent = (item: VaultItem) => item.source === 'student';
export const sharedResourceId = (item: VaultItem) => item.id.replace(/^s_/, '');
