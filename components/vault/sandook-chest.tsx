'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowLeft, BookOpen, Download, ExternalLink, FileCheck2, FileText,
  FlaskConical, Layers, NotebookPen, Pin, PinOff, ScrollText, Sparkles, X,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { SkeletonCard } from '@/components/ui/display';
import { SearchInput } from '@/components/ui/interactive';
import { toDrivePreviewUrl } from '@/lib/drive-preview.mjs';
import { EXAM_LABEL, VAULT_KIND_LABEL, type VaultKind } from '@/lib/vault/classify.mjs';
import type { SubjectCard as Subject, SubjectShelf, VaultItem } from '@/lib/vault/query.mjs';
import { VaultFileList } from './file-list';
import { countOpen, previewSource, useDoneFiles, useRecentFiles, useRecentSubjects, useShelf } from './use-vault';

export type SandookPalette = {
  name: string;
  woodTop: string;
  woodMid: string;
  woodDeep: string;
  rimLight: string;
  glow: string;
  accent: string;
};

/** 14 distinct jewel-toned Castle Sandook finishes so neighboring subjects always look visually distinct. */
export const SANDOOK_PALETTES: readonly SandookPalette[] = [
  { name: 'Royal Crimson', woodTop: '#dc2626', woodMid: '#991b1b', woodDeep: '#450a0a', rimLight: '#ffd8a8', glow: 'rgba(220, 38, 38, 0.42)', accent: '#ef4444' },
  { name: 'Imperial Cobalt', woodTop: '#2563eb', woodMid: '#1e40af', woodDeep: '#172554', rimLight: '#dbeafe', glow: 'rgba(37, 99, 235, 0.42)', accent: '#3b82f6' },
  { name: 'Sunburst Orange', woodTop: '#f97316', woodMid: '#ea580c', woodDeep: '#7c2d12', rimLight: '#ffedd5', glow: 'rgba(249, 115, 22, 0.45)', accent: '#fb923c' },
  { name: 'Electric Violet', woodTop: '#8b5cf6', woodMid: '#6d28d9', woodDeep: '#3b0764', rimLight: '#ede9fe', glow: 'rgba(139, 92, 246, 0.42)', accent: '#a78bfa' },
  { name: 'Emerald Mint', woodTop: '#10b981', woodMid: '#047857', woodDeep: '#022c22', rimLight: '#d1fae5', glow: 'rgba(16, 185, 129, 0.4)', accent: '#34d399' },
  { name: 'Magenta Rose', woodTop: '#ec4899', woodMid: '#be185d', woodDeep: '#500724', rimLight: '#fce7f3', glow: 'rgba(236, 72, 153, 0.42)', accent: '#f472b6' },
  { name: 'Turquoise Cyan', woodTop: '#06b6d4', woodMid: '#0e7490', woodDeep: '#083344', rimLight: '#cffafe', glow: 'rgba(6, 182, 212, 0.4)', accent: '#22d3ee' },
  { name: 'Golden Amber', woodTop: '#d97706', woodMid: '#b45309', woodDeep: '#451a03', rimLight: '#fef3c7', glow: 'rgba(217, 119, 6, 0.42)', accent: '#f59e0b' },
  { name: 'Indigo Bastion', woodTop: '#4f46e5', woodMid: '#3730a3', woodDeep: '#1e1b4b', rimLight: '#e0e7ff', glow: 'rgba(79, 70, 229, 0.42)', accent: '#6366f1' },
  { name: 'Olive Keep', woodTop: '#65a30d', woodMid: '#4d7c0f', woodDeep: '#1a2e05', rimLight: '#ecfccb', glow: 'rgba(101, 163, 13, 0.4)', accent: '#84cc16' },
  { name: 'Plum Citadel', woodTop: '#c026d3', woodMid: '#86198f', woodDeep: '#4a044e', rimLight: '#fae8ff', glow: 'rgba(192, 38, 211, 0.42)', accent: '#e879f9' },
  { name: 'Obsidian Slate', woodTop: '#334155', woodMid: '#1e293b', woodDeep: '#0f172a', rimLight: '#cbd5e1', glow: 'rgba(71, 85, 105, 0.4)', accent: '#64748b' },
  { name: 'Mahogany Teak', woodTop: '#b45309', woodMid: '#78350f', woodDeep: '#451a03', rimLight: '#fde68a', glow: 'rgba(180, 83, 9, 0.4)', accent: '#d97706' },
  { name: 'Cerulean Sky', woodTop: '#0284c7', woodMid: '#0369a1', woodDeep: '#082f49', rimLight: '#e0f2fe', glow: 'rgba(2, 132, 199, 0.4)', accent: '#38bdf8' },
];

export function sandookPaletteOf(slug: string, uniqueIndex?: number): SandookPalette {
  if (typeof uniqueIndex === 'number' && uniqueIndex >= 0) {
    return SANDOOK_PALETTES[uniqueIndex % SANDOOK_PALETTES.length];
  }
  const hash = [...slug].reduce((sum, ch) => (sum * 33 + ch.charCodeAt(0)) >>> 0, 11);
  return SANDOOK_PALETTES[hash % SANDOOK_PALETTES.length];
}

const KIND_CARD_META: Record<string, { label: string; icon: typeof FileText; chipClass: string; rarity: string }> = {
  NOTE: { label: 'Notes', icon: NotebookPen, chipClass: 'is-notes', rarity: 'Legendary' },
  TUTORIAL: { label: 'Tutorials', icon: ScrollText, chipClass: 'is-tut', rarity: 'Epic' },
  PYQ: { label: 'PYQs', icon: FileCheck2, chipClass: 'is-pyq', rarity: 'Mythic' },
  LAB: { label: 'Labs', icon: FlaskConical, chipClass: 'is-lab', rarity: 'Rare' },
  SLIDES: { label: 'Slides', icon: Layers, chipClass: 'is-slides', rarity: 'Epic' },
  BOOK: { label: 'Books', icon: BookOpen, chipClass: 'is-books', rarity: 'Mythic' },
  ASSIGNMENT: { label: 'Assignments', icon: FileText, chipClass: 'is-tut', rarity: 'Rare' },
  CHEAT_SHEET: { label: 'Cheat Sheets', icon: Sparkles, chipClass: 'is-notes', rarity: 'Mythic' },
  SYLLABUS: { label: 'Syllabus', icon: BookOpen, chipClass: 'is-slides', rarity: 'Common' },
};

function cleanTitle(raw: string) {
  return raw.replace(/\.(pdf|docx?|pptx?|xlsx?|zip|txt|jpe?g|png)$/i, '').trim();
}

export function sandookSubjectDescription(subject: Subject): string {
  const isLab = /\blab\b|workshop/i.test(subject.name);
  const track = isLab ? 'Practical lab course' : 'Core theory course';
  const semText = subject.semesters.length ? `Sem ${subject.semesters.join('/')}` : 'JIIT Noida';
  const hasNotes = (subject.kinds.NOTE ?? 0) > 0 || (subject.kinds.SLIDES ?? 0) > 0;
  const hasPyq = (subject.kinds.PYQ ?? 0) > 0;
  const hasTut = (subject.kinds.TUTORIAL ?? 0) > 0 || (subject.kinds.ASSIGNMENT ?? 0) > 0;
  const pillars = [
    hasNotes ? 'lecture notes' : null,
    hasTut ? (isLab ? 'lab sheets & assignments' : 'tutorials') : null,
    hasPyq ? 'midsem & endsem PYQs' : null,
  ].filter(Boolean);
  return pillars.length
    ? `${track} (${semText}) · Verified ${pillars.join(', ')}.`
    : `${track} (${semText}) · Curated JIIT study vault.`;
}

/**
 * Mini 3D Back-Hinged Castle Sandook icon on subject cards.
 * Two brass hook-hinges sit visibly behind the rear rim; hovering pivots the lid open upward from those back hooks.
 */
export function MiniSandookIcon({
  slug,
  paletteIndex,
  isOpen = false,
  size = 70,
}: {
  slug: string;
  paletteIndex?: number;
  isOpen?: boolean;
  size?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const tone = sandookPaletteOf(slug, paletteIndex);
  return (
    <svg
      width={size}
      height={Math.round(size * 0.9)}
      viewBox="0 0 92 84"
      fill="none"
      aria-hidden="true"
      className={`sandook-mini-svg${isOpen ? ' is-open' : ''}`}
    >
      <defs>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={tone.woodTop} />
          <stop offset="55%" stopColor={tone.woodMid} />
          <stop offset="100%" stopColor={tone.woodDeep} />
        </linearGradient>
        <linearGradient id={`${uid}-copper`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4e6" />
          <stop offset="45%" stopColor="#ffb347" />
          <stop offset="100%" stopColor="#e67700" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="46" cy="75" rx="34" ry="5.5" fill={tone.glow} opacity="0.55" />

      {/* Inner open cavity revealed when lid swings up on back hinges */}
      <path d="M13 38 L79 38 L75 47 L17 47 Z" fill="#180b04" />
      <ellipse cx="46" cy="39" rx="26" ry="5" fill="#ffb347" opacity="0.55" />

      {/* Two rear hook hinges bolted behind the top back edge */}
      <g>
        <path d="M21 27 C21 23, 29 23, 29 27 L29 38 L21 38 Z" fill={`url(#${uid}-copper)`} stroke="#431407" strokeWidth="1" />
        <circle cx="25" cy="29" r="1.7" fill="#431407" />
        <path d="M63 27 C63 23, 71 23, 71 27 L71 38 L63 38 Z" fill={`url(#${uid}-copper)`} stroke="#431407" strokeWidth="1" />
        <circle cx="67" cy="29" r="1.7" fill="#431407" />
      </g>

      {/* Bright file scroll peeking inside chest cavity */}
      <rect x="25" y="24" width="42" height="15" rx="3.5" fill="#fffaf0" stroke="#ffb347" strokeWidth="1" opacity={isOpen ? 0.98 : 0.48} className="sandook-mini-peek" />

      {/* Back-hinged curved lid (pivots upward from the rear hinge line at y=36) */}
      <g className="sandook-mini-lid">
        <path d="M11 38 C11 18, 81 18, 81 38 Z" fill={`url(#${uid}-wood)`} stroke="#281207" strokeWidth="1.5" />
        <path d="M15 35 C19 23, 73 23, 77 35" stroke={tone.rimLight} strokeOpacity="0.55" strokeWidth="1.2" />
        <path d="M25 22 L25 38 M67 22 L67 38" stroke={`url(#${uid}-copper)`} strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Lower chest box */}
      <rect x="12" y="38" width="68" height="35" rx="7" fill={`url(#${uid}-wood)`} stroke="#281207" strokeWidth="1.5" />
      <rect x="22.5" y="39" width="5" height="34" rx="1.5" fill={`url(#${uid}-copper)`} />
      <rect x="64.5" y="39" width="5" height="34" rx="1.5" fill={`url(#${uid}-copper)`} />
      <rect x="10.5" y="36.5" width="71" height="5.5" rx="2.5" fill={`url(#${uid}-copper)`} />

      {/* Center bright-orange keyhole lockplate */}
      <rect x="39" y="34" width="14" height="15" rx="3.5" fill={`url(#${uid}-copper)`} stroke="#431407" strokeWidth="1" />
      <circle cx="46" cy="41.5" r="2.2" fill="#1e1b4b" />
      <path d="M46 43.5 L46 46.5" stroke="#1e1b4b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Full-card 3D Castle Sandook chest artwork (wider treasure-chest silhouette, rear hook hinges,
 * curved domed roof, tapered wood plank front, corner feet, keyhole clasp, and twin metallic straps).
 * All subject metadata, title, and actions sit strictly inside x=72..288 between the two vertical straps.
 */
export function SubjectSandookGraphic({
  slug,
  paletteIndex,
}: {
  slug: string;
  paletteIndex?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const tone = sandookPaletteOf(slug, paletteIndex);

  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      className="sandook-chest-svg"
    >
      <defs>
        <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone.rimLight} stopOpacity="0.95" />
          <stop offset="18%" stopColor={tone.woodTop} />
          <stop offset="100%" stopColor={tone.woodMid} />
        </linearGradient>
        <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone.woodMid} />
          <stop offset="55%" stopColor={tone.woodDeep} />
          <stop offset="100%" stopColor="#120804" />
        </linearGradient>
        <linearGradient id={`${uid}-strap`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c2410c" />
          <stop offset="32%" stopColor="#ffb347" />
          <stop offset="52%" stopColor="#fff4e6" />
          <stop offset="76%" stopColor="#ffa94d" />
          <stop offset="100%" stopColor="#9a3412" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4e6" />
          <stop offset="45%" stopColor="#ffb347" />
          <stop offset="100%" stopColor="#d9480f" />
        </linearGradient>
        <radialGradient id={`${uid}-inset`} cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="#070a14" stopOpacity="0.54" />
          <stop offset="75%" stopColor="#070a14" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#070a14" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="180" cy="212" rx="146" ry="6" fill={tone.glow} opacity="0.65" />

      {/* Two solid metallic corner feet */}
      <path d="M26 200 L52 200 L48 214 L30 214 Z" fill={`url(#${uid}-rim)`} stroke="#281207" strokeWidth="1.5" />
      <path d="M308 200 L334 200 L330 214 L312 214 Z" fill={`url(#${uid}-rim)`} stroke="#281207" strokeWidth="1.5" />

      {/* Tapered Lower Wooden Chest Body */}
      <path d="M16 74 L344 74 L330 202 L30 202 Z" fill={`url(#${uid}-wall)`} stroke="#241007" strokeWidth="2.2" />

      {/* Left & Right 3D angled side facets */}
      <path d="M16 74 L46 74 L52 202 L30 202 Z" fill="#000000" opacity="0.24" />
      <path d="M314 74 L344 74 L330 202 L308 202 Z" fill="#000000" opacity="0.28" />

      {/* Carved horizontal wood plank grooves */}
      <line x1="21" y1="114" x2="339" y2="114" stroke="#000000" strokeOpacity="0.34" strokeWidth="1.3" />
      <line x1="21" y1="115.5" x2="339" y2="115.5" stroke={tone.rimLight} strokeOpacity="0.16" strokeWidth="1" />
      <line x1="25" y1="158" x2="335" y2="158" stroke="#000000" strokeOpacity="0.34" strokeWidth="1.3" />
      <line x1="25" y1="159.5" x2="335" y2="159.5" stroke={tone.rimLight} strokeOpacity="0.16" strokeWidth="1" />

      {/* Subtle dark wood wash behind central text (between straps only) */}
      <rect x="66" y="84" width="228" height="114" rx="14" fill={`url(#${uid}-inset)`} />

      {/* Left & Right Vertical Sunlit-Orange Metallic Chest Straps + Rivets */}
      <path d="M44 74 L62 74 L67 202 L50 202 Z" fill={`url(#${uid}-strap)`} stroke="#431407" strokeWidth="1.2" />
      <path d="M298 74 L316 74 L310 202 L293 202 Z" fill={`url(#${uid}-strap)`} stroke="#431407" strokeWidth="1.2" />
      <circle cx="53.5" cy="96" r="2.2" fill="#431407" />
      <circle cx="55.5" cy="140" r="2.2" fill="#431407" />
      <circle cx="57.5" cy="186" r="2.2" fill="#431407" />
      <circle cx="306.5" cy="96" r="2.2" fill="#431407" />
      <circle cx="304.5" cy="140" r="2.2" fill="#431407" />
      <circle cx="302.5" cy="186" r="2.2" fill="#431407" />

      {/* Warm golden gleam slit exposed when domed lid hinges upward */}
      <rect x="20" y="69" width="320" height="7" rx="3.5" fill="#ffb347" opacity="0" className="sandook-svg-gleam" />

      {/* Back-Hinged Domed Roof Group (unlatches & lifts from rear hook hinges on hover) */}
      <g className="sandook-svg-lid">
        {/* Twin rear copper hook hinges bolted behind the top chest crown */}
        <path d="M47 16 C47 9, 61 9, 61 16 L61 28 L47 28 Z" fill={`url(#${uid}-rim)`} stroke="#431407" strokeWidth="1.3" />
        <circle cx="54" cy="17.5" r="2.1" fill="#431407" />
        <path d="M299 16 C299 9, 313 9, 313 16 L313 28 L299 28 Z" fill={`url(#${uid}-rim)`} stroke="#431407" strokeWidth="1.3" />
        <circle cx="306" cy="17.5" r="2.1" fill="#431407" />

        {/* Vaulted Domed Chest Lid */}
        <path
          d="M12 72 C14 21, 56 14, 180 14 C304 14, 346 21, 348 72 Z"
          fill={`url(#${uid}-lid)`}
          stroke="#241007"
          strokeWidth="2.2"
        />
        <path
          d="M20 66 C23 26, 60 20, 180 20 C300 20, 337 26, 340 66"
          stroke="#ffffff"
          strokeOpacity="0.34"
          strokeWidth="1.6"
        />
        <line x1="21" y1="45" x2="339" y2="45" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.2" />

        {/* Curved Metallic Lid Straps matching lower chest straps seamlessly */}
        <path d="M44 72 C45 27, 49 18, 55 17 L64 17 C62 27, 62 50, 62 72 Z" fill={`url(#${uid}-strap)`} stroke="#431407" strokeWidth="1.2" />
        <path d="M298 72 C298 50, 298 27, 296 17 L305 17 C311 18, 315 27, 316 72 Z" fill={`url(#${uid}-strap)`} stroke="#431407" strokeWidth="1.2" />

        {/* Horizontal Metallic Rim Band & Center Keyhole Clasp */}
        <rect x="8" y="67" width="344" height="9.5" rx="4.75" fill={`url(#${uid}-rim)`} stroke="#431407" strokeWidth="1.4" />
        <path d="M164 62 H196 V79 C196 87.5, 188 92, 180 93 C172 92, 164 87.5, 164 79 Z" fill={`url(#${uid}-rim)`} stroke="#431407" strokeWidth="1.4" />
        <circle cx="180" cy="75.5" r="3" fill="#2b1400" />
        <path d="M180 78.5 L180 84.5" stroke="#2b1400" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

type ShelfPayload = { shelf: SubjectShelf; voted: string[]; canVote: boolean };

/**
 * Centered BGMI-Style Sandook Loot Popup Modal for ONE Subject:
 * - Opens as a floating popup over a blurred scrim (other subjects hidden behind / absent).
 * - Starts shut, then visibly unlatches and swings its domed lid UP & BACK from its two rear hook hinges.
 * - Real subject files erupt directly out of the open chest interior and are clickable to preview immediately,
 *   followed by full category filters & the complete file list.
 */
export function SandookLootView({
  subject,
  paletteIndex,
  onBack,
}: {
  subject: Subject;
  paletteIndex?: number;
  onBack: () => void;
}) {
  const uid = useId().replace(/:/g, '');
  const tone = sandookPaletteOf(subject.slug, paletteIndex);
  const { isPinned, toggle: togglePin } = useShelf();
  const { visit } = useRecentSubjects();
  const { doneIn } = useDoneFiles();
  const { remember } = useRecentFiles();
  const pinned = isPinned(subject.slug);
  const doneCount = Math.min(subject.total, doneIn(subject.slug).length);

  // Brief shut -> hinged-open transition so user watches the rear hook hinges flip open the lid
  const [lidOpen, setLidOpen] = useState(false);
  const [preview, setPreview] = useState<{ item: VaultItem; src: string } | null>(null);

  const topKinds = useMemo(() => {
    return Object.entries(subject.kinds)
      .filter(([, count]) => (count ?? 0) > 0)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
      .slice(0, 4)
      .map(([kind, count]) => ({
        kind: kind as VaultKind,
        count: count ?? 0,
        meta: KIND_CARD_META[kind] ?? { label: VAULT_KIND_LABEL[kind as VaultKind] ?? kind, icon: FileText, chipClass: 'is-notes', rarity: 'Loot' },
      }));
  }, [subject.kinds]);

  const [cache, setCache] = useState<Record<string, ShelfPayload>>({});
  const [errorBySlug, setErrorBySlug] = useState<Record<string, string>>({});
  const [kindBySlug, setKindBySlug] = useState<Record<string, VaultKind | 'ALL'>>({});
  const [queryBySlug, setQueryBySlug] = useState<Record<string, string>>({});

  const currentPayload = cache[subject.slug] ?? null;
  const fetchError = errorBySlug[subject.slug] ?? '';
  const activeKind = kindBySlug[subject.slug] ?? 'ALL';
  const fileQuery = queryBySlug[subject.slug] ?? '';
  const isLoading = !currentPayload && !fetchError;

  // Pick up to 4 standout real files across categories that erupt directly out of the Sandook mouth
  const featuredLootFiles = useMemo(() => {
    if (!currentPayload) return [];
    const picked: VaultItem[] = [];
    const seen = new Set<string>();
    for (const group of currentPayload.shelf.groups) {
      if (picked.length >= 4) break;
      const first = group.items[0];
      if (first && !seen.has(first.id)) {
        seen.add(first.id);
        picked.push(first);
      }
    }
    if (picked.length < 4) {
      for (const group of currentPayload.shelf.groups) {
        for (const item of group.items) {
          if (picked.length >= 4) break;
          if (!seen.has(item.id)) {
            seen.add(item.id);
            picked.push(item);
          }
        }
      }
    }
    return picked;
  }, [currentPayload]);

  useEffect(() => {
    visit(subject.slug);
    const timer = window.setTimeout(() => setLidOpen(true), 95);
    if (cache[subject.slug]) return () => window.clearTimeout(timer);

    const controller = new AbortController();
    void fetch(`/api/vault/subject?slug=${encodeURIComponent(subject.slug)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async res => {
        if (!res.ok) throw new Error('Could not open this Sandook right now.');
        return (await res.json()) as ShelfPayload;
      })
      .then(data => {
        if (controller.signal.aborted) return;
        setErrorBySlug(prev => {
          if (!prev[subject.slug]) return prev;
          const next = { ...prev };
          delete next[subject.slug];
          return next;
        });
        setCache(prev => ({ ...prev, [subject.slug]: data }));
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Could not load study files.';
        setErrorBySlug(prev => ({ ...prev, [subject.slug]: msg }));
      });
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [subject.slug, cache, visit]);

  // Escape closes preview first, otherwise returns to all subjects
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (preview) {
        setPreview(null);
        return;
      }
      if (document.querySelector('.dialog-root')) return;
      onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack, preview]);

  const openPoppedFile = (event: React.MouseEvent, item: VaultItem) => {
    remember(item.id);
    countOpen(item.subjectSlug);
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    const src = previewSource(item, toDrivePreviewUrl(item.href));
    if (!src) return;
    event.preventDefault();
    setPreview({ item, src });
  };

  const filteredGroups = useMemo(() => {
    if (!currentPayload) return [];
    const terms = fileQuery.toLowerCase().split(/\s+/).filter(Boolean);
    return currentPayload.shelf.groups
      .filter(group => activeKind === 'ALL' || group.kind === activeKind)
      .map(group => ({
        ...group,
        items: group.items.filter(item => {
          if (!terms.length) return true;
          const hay = `${item.title} ${item.exam ?? ''} ${item.year ?? ''}`.toLowerCase();
          return terms.every(t => hay.includes(t));
        }),
      }))
      .filter(group => group.items.length > 0);
  }, [currentPayload, activeKind, fileQuery]);

  const flattenItems = (groups: { kind: VaultKind; items: VaultItem[] }[]) => groups.flatMap(g => g.items);

  return (
    <div
      className="sandook-popup-backdrop"
      onClick={event => {
        if (event.target === event.currentTarget) onBack();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="sandook-loot-modal card"
        style={{ '--sandook-tint': tone.woodTop, '--sandook-glow': tone.glow, '--sandook-accent': tone.accent } as React.CSSProperties}
        aria-labelledby="sandook-loot-title"
      >
        {/* Top Bar: Back + Actions + Close × */}
        <div className="sandook-loot-topbar">
          <button type="button" className="btn btn-sm btn-secondary" onClick={onBack}>
            <ArrowLeft size={15} aria-hidden="true" /> Back to All Subjects
          </button>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {doneCount > 0 && <span className="chip-static">{doneCount} of {subject.total} done</span>}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              aria-pressed={pinned}
              onClick={() => togglePin(subject.slug)}
            >
              {pinned ? <><PinOff size={14} aria-hidden="true" /> Unpin</> : <><Pin size={14} aria-hidden="true" /> Pin to shelf</>}
            </button>
            <Link href={`/vault/subject/${subject.slug}`} className="btn btn-sm btn-brand">
              <ExternalLink size={14} aria-hidden="true" /> Full Subject Page
            </Link>
            <button
              type="button"
              className="icon-btn"
              aria-label="Close Sandook popup"
              title="Close popup"
              onClick={onBack}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* BGMI Crate Loot Stage: Open Back-Hinged Chest + Real Files Popping Directly Out of Chest (no background light rays) */}
        <div className={`sandook-loot-hero${lidOpen ? ' is-hinge-open' : ' is-hinge-closed'}`}>
          {/* Back-Hinged Chest + Erupting Loot Files Overlapping Directly Out of Open Box */}
          <div className="sandook-crate-erupt-stage">
            {/* Real Subject Files Popping Straight Out of the Opened Sandook */}
            {lidOpen && featuredLootFiles.length > 0 && (
              <div className="sandook-erupt-files" aria-label="Featured files popping out of Sandook">
                {featuredLootFiles.map((item, idx) => {
                  const meta = KIND_CARD_META[item.kind] ?? { label: VAULT_KIND_LABEL[item.kind], icon: FileText, chipClass: 'is-notes', rarity: 'Loot' };
                  const Icon = meta.icon;
                  const sub = [item.exam ? EXAM_LABEL[item.exam] : null, item.year ? String(item.year) : null].filter(Boolean).join(' · ') || meta.label;
                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={event => openPoppedFile(event, item)}
                      style={{ '--loot-delay': `${140 + idx * 75}ms`, '--fan-idx': idx } as React.CSSProperties}
                      className={`sandook-erupt-card ${meta.chipClass} sandook-erupt-${idx}`}
                    >
                      <span className="sandook-erupt-top">
                        <span className="sandook-drop-rarity">{meta.rarity}</span>
                        <Icon size={13} aria-hidden="true" />
                      </span>
                      <strong className="sandook-erupt-name">{cleanTitle(item.title)}</strong>
                      <span className="sandook-erupt-meta">{sub} · Open ↗</span>
                    </a>
                  );
                })}
              </div>
            )}

            {/* True 3D Open-Box Chest with Explicit Back Hook Hinges & High Swung-Back Lid */}
            <div className="sandook-loot-chest-wrap" aria-hidden="true">
              <svg viewBox="0 0 380 264" className="sandook-loot-svg" fill="none">
                <defs>
                  <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={tone.woodTop} />
                    <stop offset="52%" stopColor={tone.woodMid} />
                    <stop offset="100%" stopColor={tone.woodDeep} />
                  </linearGradient>
                  <linearGradient id={`${uid}-cavity`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#120602" />
                    <stop offset="100%" stopColor="#3b1605" />
                  </linearGradient>
                  <linearGradient id={`${uid}-lid-inner`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1f0b04" />
                    <stop offset="100%" stopColor="#4c1c08" />
                  </linearGradient>
                  <linearGradient id={`${uid}-orange-metal`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff7ed" />
                    <stop offset="48%" stopColor="#ffb347" />
                    <stop offset="100%" stopColor="#e67700" />
                  </linearGradient>
                  <radialGradient id={`${uid}-aura`} cx="50%" cy="56%" r="54%">
                    <stop offset="0%" stopColor="#ffc078" stopOpacity="0.95" />
                    <stop offset="55%" stopColor="#ffa94d" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#ff922b" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Ground drop shadow */}
                <ellipse cx="190" cy="248" rx="146" ry="13" fill="rgba(10, 14, 28, 0.42)" />

                {/* LOWER CHEST BACK RIM & OPEN BOX CAVITY (clearly visible behind swung-back lid!) */}
                <path
                  d="M72 118 L308 118 L330 144 L50 144 Z"
                  fill={`url(#${uid}-cavity)`}
                  stroke={`url(#${uid}-orange-metal)`}
                  strokeWidth="3"
                />
                {/* Inner glowing treasure floor inside open box */}
                <ellipse cx="190" cy="136" rx="112" ry="12" fill="#ffa94d" opacity="0.88" />
                <ellipse cx="190" cy="132" rx="88" ry="8" fill="#fff4e6" opacity="0.72" />

                {/* TWO REAL CURVED BACK HOOK HINGES mounted directly on the chest back edge (y=102..126) */}
                <g className="sandook-back-hinges">
                  {/* Left hook hinge: back-wall plate + barrel knuckle + upward hook gripping lid */}
                  <rect x="94" y="114" width="28" height="14" rx="4" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.6" />
                  <path d="M98 114 L98 98 C98 90, 118 90, 118 98 L118 114" fill="none" stroke={`url(#${uid}-orange-metal)`} strokeWidth="7" strokeLinecap="round" />
                  <rect x="91" y="109" width="34" height="8" rx="4" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.4" />
                  <circle cx="101" cy="113" r="2.2" fill="#431407" />
                  <circle cx="115" cy="113" r="2.2" fill="#431407" />

                  {/* Right hook hinge */}
                  <rect x="258" y="114" width="28" height="14" rx="4" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.6" />
                  <path d="M262 114 L262 98 C262 90, 282 90, 282 98 L282 114" fill="none" stroke={`url(#${uid}-orange-metal)`} strokeWidth="7" strokeLinecap="round" />
                  <rect x="255" y="109" width="34" height="8" rx="4" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.4" />
                  <circle cx="265" cy="113" r="2.2" fill="#431407" />
                  <circle cx="279" cy="113" r="2.2" fill="#431407" />
                </g>

                {/* SWUNG-BACK HINGED LID: lifted HIGH above chest mouth and tilted back from rear hooks at y=108! */}
                <g className="sandook-lid-hinged-open">
                  {/* Top dome flipped upward & back */}
                  <path
                    d="M72 108 C72 18, 308 18, 308 108 L294 92 C294 34, 86 34, 86 92 Z"
                    fill={`url(#${uid}-body)`}
                    stroke="#261206"
                    strokeWidth="2.5"
                  />
                  {/* Exposed recessed underside ceiling of lifted lid */}
                  <path
                    d="M72 108 L308 108 C294 38, 86 38, 72 108 Z"
                    fill={`url(#${uid}-lid-inner)`}
                    stroke={`url(#${uid}-orange-metal)`}
                    strokeWidth="2.8"
                  />
                  {/* Interior warm highlight inside lifted lid */}
                  <path d="M96 96 C112 52, 268 52, 284 96" stroke="#ffc078" strokeOpacity="0.5" strokeWidth="2" />
                  {/* Twin bright-orange lid straps curving up over swung-back lid */}
                  <path d="M108 106 L108 42 M272 106 L272 42" stroke={`url(#${uid}-orange-metal)`} strokeWidth="11" strokeLinecap="round" />
                  {/* Top front clasp pin lifted open with the lid */}
                  <rect x="178" y="34" width="24" height="14" rx="5" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.5" />
                </g>

                {/* LOWER WOODEN CHEST FRONT BODY */}
                <path
                  d="M50 144 L330 144 L318 232 C317 238, 311 242, 304 242 L76 242 C69 242, 63 238, 62 232 Z"
                  fill={`url(#${uid}-body)`}
                  stroke="#261206"
                  strokeWidth="2.6"
                />
                {/* Inset decorative panel */}
                <rect x="74" y="162" width="232" height="64" rx="10" fill="rgba(0,0,0,0.22)" stroke="rgba(255, 192, 120, 0.48)" strokeWidth="1.5" />
                {/* Side vertical bright-orange straps */}
                <rect x="96" y="144" width="14" height="98" rx="3" fill={`url(#${uid}-orange-metal)`} />
                <rect x="270" y="144" width="14" height="98" rx="3" fill={`url(#${uid}-orange-metal)`} />
                {/* Front horizontal metal rim bar */}
                <rect x="46" y="140" width="288" height="10" rx="5" fill={`url(#${uid}-orange-metal)`} stroke="#431407" strokeWidth="1.4" />

                {/* Front keyhole lockplate (unlocked!) */}
                <path
                  d="M168 138 L212 138 L212 168 C212 180, 201 188, 190 188 C179 188, 168 180, 168 168 Z"
                  fill={`url(#${uid}-orange-metal)`}
                  stroke="#431407"
                  strokeWidth="2"
                />
                <circle cx="190" cy="158" r="5" fill="#1e1b4b" />
                <path d="M190 163 L190 175" stroke="#1e1b4b" strokeWidth="3.4" strokeLinecap="round" />
              </svg>
            </div>
          </div>

          {/* Subject Crate Header */}
          <div className="sandook-loot-headline">
            <div className="sandook-plate-meta">
              {subject.code && <span className="sandook-code-pill">{subject.code}</span>}
              <span className="sandook-count-pill">{subject.total} {subject.total === 1 ? 'Loot File' : 'Loot Files'} Unlocked</span>
              <span className="sandook-verified-pill">★ VERIFIED VAULT</span>
            </div>
            <h2 id="sandook-loot-title" className="sandook-loot-title">{subject.name}</h2>
            <p className="sandook-loot-desc">{sandookSubjectDescription(subject)}</p>
          </div>

          {/* Category Loot Filter Drop Cards */}
          <div className="sandook-loot-drops">
            {topKinds.map((entry, idx) => {
              const Icon = entry.meta.icon;
              const active = activeKind === entry.kind;
              return (
                <button
                  key={entry.kind}
                  type="button"
                  style={{ '--loot-delay': `${idx * 65}ms` } as React.CSSProperties}
                  className={`sandook-drop-card ${entry.meta.chipClass}${active ? ' is-active' : ''}`}
                  onClick={() => setKindBySlug(prev => ({ ...prev, [subject.slug]: active ? 'ALL' : entry.kind }))}
                >
                  <span className="sandook-drop-rarity">{entry.meta.rarity}</span>
                  <span className="sandook-drop-row">
                    <Icon size={15} aria-hidden="true" />
                    <strong>{entry.meta.label}</strong>
                  </span>
                  <span className="sandook-drop-count">{entry.count} {entry.count === 1 ? 'File' : 'Files'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Subject Files List inside Popup */}
        <div className="sandook-contents" aria-live="polite">
          {isLoading ? (
            <div className="stack">
              <SkeletonCard lines={4} />
              <SkeletonCard lines={4} />
            </div>
          ) : fetchError && !currentPayload ? (
            <div className="notice notice-danger" role="alert">
              <div>{fetchError}</div>
            </div>
          ) : currentPayload ? (
            <div className="stack">
              <div className="sandook-drawer-controls">
                <div className="chip-group" role="tablist" aria-label="Filter materials inside Sandook">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeKind === 'ALL'}
                    className={`chip${activeKind === 'ALL' ? ' is-active' : ''}`}
                    onClick={() => setKindBySlug(prev => ({ ...prev, [subject.slug]: 'ALL' }))}
                  >
                    All Loot ({currentPayload.shelf.total})
                  </button>
                  {currentPayload.shelf.groups.map(group => (
                    <button
                      key={group.kind}
                      type="button"
                      role="tab"
                      aria-selected={activeKind === group.kind}
                      className={`chip${activeKind === group.kind ? ' is-active' : ''}`}
                      onClick={() => setKindBySlug(prev => ({ ...prev, [subject.slug]: group.kind }))}
                    >
                      {KIND_CARD_META[group.kind]?.label ?? VAULT_KIND_LABEL[group.kind]} ({group.items.length})
                    </button>
                  ))}
                </div>
                <div className="sandook-file-search">
                  <SearchInput
                    value={fileQuery}
                    onChange={val => setQueryBySlug(prev => ({ ...prev, [subject.slug]: val }))}
                    label="Filter files in Sandook"
                    placeholder="Filter notes, unit, tut, T1/T2/T3..."
                  />
                </div>
              </div>

              {filteredGroups.length === 0 ? (
                <p className="small muted">No files match &ldquo;{fileQuery}&rdquo; in this category.</p>
              ) : activeKind === 'ALL' && !fileQuery.trim() ? (
                <div className="stack">
                  {filteredGroups.map((group, gIdx) => (
                    <div
                      key={group.kind}
                      className="sandook-group sandook-loot-group"
                      style={{ '--loot-delay': `${gIdx * 65}ms` } as React.CSSProperties}
                    >
                      <h3 className="sandook-group-title">
                        <span>{VAULT_KIND_LABEL[group.kind]}</span>
                        <span className="sandook-code-pill">{group.items.length}</span>
                      </h3>
                      <VaultFileList
                        items={group.items}
                        voted={currentPayload.voted}
                        canVote={currentPayload.canVote}
                        hideSubject
                        label={`${subject.name} ${VAULT_KIND_LABEL[group.kind]}`}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="sandook-loot-group">
                  <VaultFileList
                    items={flattenItems(filteredGroups)}
                    voted={currentPayload.voted}
                    canVote={currentPayload.canVote}
                    hideSubject
                    label={`${subject.name} study files`}
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* In-app file preview modal for files clicked straight out of the Sandook mouth */}
      <Dialog
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.item.title ?? 'Preview'}
        size="xl"
        footer={preview && (
          <>
            {preview.item.download && <a className="btn btn-secondary" href={preview.item.download} target="_blank" rel="noopener noreferrer"><Download size={16} aria-hidden="true" /> Download</a>}
            <a className="btn btn-brand" href={preview.item.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Open in new tab</a>
          </>
        )}
      >
        {preview && <iframe className="vault-preview" src={preview.src} title={preview.item.title} loading="lazy" allow="fullscreen" />}
      </Dialog>
    </div>
  );
}
