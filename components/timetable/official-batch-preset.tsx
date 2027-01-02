'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Check, ChevronDown, Layers3, Search, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';
import {
  campusOfBatch,
  EVEN_2027_SEMESTERS,
  officialBatchGroups,
  officialBatches,
  officialBatchSummary,
  officialBatchTimetable,
  officialSemesterMeta,
  type Even2027Semester,
} from '@/lib/timetable/even-2027.mjs';
import { useTimetable } from './use-timetable';

const PRESET_BATCH_KEY = 'jiit-toppers:official-batch:v1';
const PRESET_SEM_KEY = 'jiit-toppers:official-semester:v1';
const isBatchString = (v: unknown): v is string => typeof v === 'string' && /^[A-Z]\d+$/.test(v);
const isCampus = (v: unknown): v is '62' | '128' => v === '62' || v === '128';
const isSemester = (v: unknown): v is Even2027Semester => v === 2 || v === 4 || v === 6 || v === 8;
const newId = () =>
  typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
    ? window.crypto.randomUUID().slice(0, 18)
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Sleek top-bar trigger (`Sem 2 · B1 ▾`) that opens a clean Sector 62 / 128
 * Semester (2 / 4 / 6 / 8) + Batch Picker modal.
 */
export function OfficialBatchModalButton({ initialBatch }: { initialBatch?: string | null }) {
  const toast = useToast();
  const [slots, setSlots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<'62' | '128'>(CAMPUS_STORAGE_KEY, '62', isCampus);
  const [savedSem, setSavedSem] = useLocalStorageState<Even2027Semester>(PRESET_SEM_KEY, 2, isSemester);
  const [savedBatch, setSavedBatch] = useLocalStorageState<string>(
    PRESET_BATCH_KEY,
    initialBatch && officialBatchSummary(initialBatch, undefined, 2) ? initialBatch : 'B1',
    isBatchString,
  );
  const [open, setOpen] = useState(false);
  const [modalCampus, setModalCampus] = useState<'62' | '128'>(campus);
  const [modalSem, setModalSem] = useState<Even2027Semester>(savedSem);
  const [pickedGroup, setPickedGroup] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [draftBatch, setDraftBatch] = useState<string>(savedBatch);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const groups = useMemo(() => officialBatchGroups(modalCampus, modalSem), [modalCampus, modalSem]);
  const allCampusBatches = useMemo(() => officialBatches(modalCampus, modalSem), [modalCampus, modalSem]);
  const semMeta = useMemo(() => officialSemesterMeta(modalCampus, modalSem), [modalCampus, modalSem]);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toUpperCase();
    const base =
      pickedGroup === 'ALL'
        ? allCampusBatches
        : (groups.find(g => g.group === pickedGroup)?.batches ?? []);
    if (!q) return base;
    return allCampusBatches.filter(b => b.includes(q));
  }, [pickedGroup, search, groups, allCampusBatches]);

  const switchCampusOrSem = (nextCampus: '62' | '128', nextSem: Even2027Semester) => {
    setModalCampus(nextCampus);
    setModalSem(nextSem);
    setPickedGroup('ALL');
    const nextList = officialBatches(nextCampus, nextSem);
    if (!nextList.includes(draftBatch) && nextList.length) {
      setDraftBatch(nextList[0]);
    }
  };

  const applyBatch = () => {
    const preset =
      officialBatchTimetable(draftBatch, modalCampus, modalSem) ??
      officialBatchTimetable(draftBatch, undefined, modalSem);
    if (!preset) return;
    const stamped = preset.map(slot => ({ ...slot, id: newId() }));
    setSlots(stamped);
    setSavedBatch(draftBatch);
    setSavedSem(modalSem);
    const detected = campusOfBatch(draftBatch, modalSem) ?? modalCampus;
    setCampus(detected);
    setOpen(false);
    toast.success(
      `Sem ${modalSem} · ${draftBatch} loaded`,
      `${stamped.length} weekly classes (Sector ${detected}).`,
    );
  };

  return (
    <>
      <button
        type="button"
        className="tt-batch-pill"
        onClick={() => {
          const initialCampus = campusOfBatch(savedBatch, savedSem) ?? campus;
          setModalCampus(initialCampus);
          setModalSem(savedSem);
          setPickedGroup('ALL');
          const list = officialBatches(initialCampus, savedSem);
          setDraftBatch(list.includes(savedBatch) ? savedBatch : (list[0] ?? savedBatch));
          setSearch('');
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Layers3 size={13} aria-hidden="true" />
        <span>{slots.length > 0 ? `Sem ${savedSem} · ${savedBatch}` : 'Pick Batch'}</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="tt-modal-backdrop"
          role="presentation"
          onClick={e => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="tt-modal" role="dialog" aria-modal="true" aria-labelledby="tt-batch-modal-title">
            <div className="tt-modal-head">
              <div className="tt-modal-title-wrap">
                <span className="tt-modal-icon" aria-hidden="true">
                  <CalendarCheck2 size={18} />
                </span>
                <div>
                  <h2 id="tt-batch-modal-title" className="tt-modal-title">Select Your Batch</h2>
                  <p className="tt-modal-sub">B.Tech Sem {modalSem} (Even 2027) · Sector {modalCampus}</p>
                </div>
              </div>
              <button type="button" className="tt-modal-close" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="chip-group" role="group" aria-label="Campus">
              {(['62', '128'] as const).map(c => (
                <button
                  key={c}
                  type="button"
                  className={modalCampus === c ? 'chip is-active' : 'chip'}
                  aria-pressed={modalCampus === c}
                  onClick={() => switchCampusOrSem(c, modalSem)}
                >
                  Sector {c} ({officialBatches(c, modalSem).length})
                </button>
              ))}
            </div>

            <div className="tt-modal-section">
              <div className="chip-group" role="group" aria-label="Semester">
                {EVEN_2027_SEMESTERS.map(sem => (
                  <button
                    key={sem}
                    type="button"
                    className={modalSem === sem ? 'chip is-active' : 'chip'}
                    aria-pressed={modalSem === sem}
                    onClick={() => switchCampusOrSem(modalCampus, sem)}
                  >
                    Sem {sem} ({officialBatches(modalCampus, sem).length})
                  </button>
                ))}
              </div>
            </div>

            {semMeta?.note && (
              <p className="small" style={{ margin: '0', display: 'flex', gap: 6, alignItems: 'flex-start', opacity: 0.85 }}>
                <TriangleAlert size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{semMeta.note}</span>
              </p>
            )}

            <div className="tt-modal-section">
              <div className="chip-group" role="group" aria-label="Branch group">
                <button
                  type="button"
                  className={pickedGroup === 'ALL' ? 'chip is-active' : 'chip'}
                  aria-pressed={pickedGroup === 'ALL'}
                  onClick={() => setPickedGroup('ALL')}
                >
                  All
                </button>
                {groups.map(group => (
                  <button
                    key={group.group}
                    type="button"
                    className={pickedGroup === group.group ? 'chip is-active' : 'chip'}
                    aria-pressed={pickedGroup === group.group}
                    onClick={() => setPickedGroup(group.group)}
                  >
                    {group.group} · {group.description.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <label className="tt-search-wrap" style={{ padding: '8px 12px' }}>
              <Search size={15} aria-hidden="true" />
              <input
                className="tt-search-input"
                type="search"
                placeholder={modalCampus === '128' ? 'Find batch (e.g. E1, F10, F19)…' : 'Find batch (e.g. A17, B7, C2)…'}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>

            <div className="tt-modal-grid" role="listbox" aria-label="Available batches">
              {filteredBatches.length === 0 ? (
                <p className="small text-muted" style={{ gridColumn: '1 / -1', margin: 0 }}>
                  No batch matches “{search.trim()}”.
                </p>
              ) : (
                filteredBatches.map(batch => {
                  const selected = draftBatch === batch;
                  return (
                    <button
                      key={batch}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`tt-batch-tile${selected ? ' is-selected' : ''}`}
                      onClick={() => setDraftBatch(batch)}
                    >
                      <span>{batch}</span>
                      {selected && <Check size={13} aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="tt-modal-foot">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="brand" onClick={applyBatch}>
                Load Sem {modalSem} · {draftBatch}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Compact inline preset loader used inside Today Dashboard's empty state.
 */
export function OfficialBatchPreset({
  compact = false,
  initialBatch,
}: {
  compact?: boolean;
  initialBatch?: string | null;
}) {
  const toast = useToast();
  const [, setSlots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<'62' | '128'>(CAMPUS_STORAGE_KEY, '62', isCampus);
  const [savedSem, setSavedSem] = useLocalStorageState<Even2027Semester>(PRESET_SEM_KEY, 2, isSemester);
  const [savedBatch, setSavedBatch] = useLocalStorageState<string>(
    PRESET_BATCH_KEY,
    initialBatch && officialBatchSummary(initialBatch, undefined, 2) ? initialBatch : 'B1',
    isBatchString,
  );
  const groups = useMemo(() => officialBatchGroups(campus, savedSem), [campus, savedSem]);
  const allBatches = useMemo(() => officialBatches(campus, savedSem), [campus, savedSem]);
  const [selectedBatch, setSelectedBatch] = useState<string>(
    allBatches.includes(savedBatch) ? savedBatch : (allBatches[0] ?? 'B1'),
  );

  const applyBatch = (batch: string) => {
    const preset =
      officialBatchTimetable(batch, campus, savedSem) ??
      officialBatchTimetable(batch, undefined, savedSem);
    if (!preset) return;
    const stamped = preset.map(slot => ({ ...slot, id: newId() }));
    setSlots(stamped);
    setSavedBatch(batch);
    toast.success(`Sem ${savedSem} · ${batch} loaded`, `${stamped.length} weekly classes (Sector ${campus}).`);
  };

  if (compact) {
    return (
      <div className="batch-offer is-ready" aria-label="Official Even 2027 batch preset">
        <p className="batch-offer-title">
          <Layers3 size={16} aria-hidden="true" />
          <strong>Official B.Tech Even 2027</strong>
        </p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="input"
            style={{ width: 'auto' }}
            aria-label="Campus"
            value={campus}
            onChange={e => {
              const next = e.target.value as '62' | '128';
              setCampus(next);
              const list = officialBatches(next, savedSem);
              if (list.length) setSelectedBatch(list[0]);
            }}
          >
            <option value="62">Sector 62</option>
            <option value="128">Sector 128</option>
          </select>
          <select
            className="input"
            style={{ width: 'auto' }}
            aria-label="Semester"
            value={savedSem}
            onChange={e => {
              const nextSem = Number(e.target.value) as Even2027Semester;
              setSavedSem(nextSem);
              const list = officialBatches(campus, nextSem);
              if (list.length) setSelectedBatch(list[0]);
            }}
          >
            {EVEN_2027_SEMESTERS.map(sem => (
              <option key={sem} value={sem}>Sem {sem}</option>
            ))}
          </select>
          <select
            className="input"
            style={{ width: 'auto' }}
            aria-label="Batch code"
            value={allBatches.includes(selectedBatch) ? selectedBatch : allBatches[0]}
            onChange={e => setSelectedBatch(e.target.value)}
          >
            {groups.map(g => (
              <optgroup key={g.group} label={g.description}>
                {g.batches.map(b => <option key={b} value={b}>{b}</option>)}
              </optgroup>
            ))}
          </select>
          <Button variant="brand" size="sm" onClick={() => applyBatch(allBatches.includes(selectedBatch) ? selectedBatch : allBatches[0])}>
            Load
          </Button>
        </div>
      </div>
    );
  }

  return <OfficialBatchModalButton initialBatch={initialBatch} />;
}
