'use client';

import { useCallback } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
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
