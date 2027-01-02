'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Check, ChevronDown, Layers3, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';
import {
  campusOfBatch,
  officialBatchGroups,
  officialBatches,
  officialBatchSummary,
  officialBatchTimetable,
} from '@/lib/timetable/even-2027.mjs';
import { useTimetable } from './use-timetable';

const PRESET_BATCH_KEY = 'jiit-toppers:official-batch:v1';
const isBatchString = (v: unknown): v is string => typeof v === 'string' && /^[A-Z]\d+$/.test(v);
const isCampus = (v: unknown): v is '62' | '128' => v === '62' || v === '128';
const newId = () =>
  typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
    ? window.crypto.randomUUID().slice(0, 18)
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Sleek top-bar trigger (`Sem 2 · B1 ▾`) that opens a clean Sector 62 / 128 Batch Picker modal.
 */
export function OfficialBatchModalButton({ initialBatch }: { initialBatch?: string | null }) {
  const toast = useToast();
  const [slots, setSlots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<'62' | '128'>(CAMPUS_STORAGE_KEY, '62', isCampus);
  const [savedBatch, setSavedBatch] = useLocalStorageState<string>(
    PRESET_BATCH_KEY,
    initialBatch && officialBatchSummary(initialBatch) ? initialBatch : 'B1',
    isBatchString,
  );
  const [open, setOpen] = useState(false);
  const [modalCampus, setModalCampus] = useState<'62' | '128'>(campus);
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

  const groups = useMemo(() => officialBatchGroups(modalCampus), [modalCampus]);
  const allCampusBatches = useMemo(() => officialBatches(modalCampus), [modalCampus]);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toUpperCase();
    const base =
      pickedGroup === 'ALL'
        ? allCampusBatches
        : (groups.find(g => g.group === pickedGroup)?.batches ?? []);
    if (!q) return base;
    return allCampusBatches.filter(b => b.includes(q));
  }, [pickedGroup, search, groups, allCampusBatches]);

  const applyBatch = () => {
    const preset = officialBatchTimetable(draftBatch, modalCampus) ?? officialBatchTimetable(draftBatch);
    if (!preset) return;
    const stamped = preset.map(slot => ({ ...slot, id: newId() }));
    setSlots(stamped);
    setSavedBatch(draftBatch);
    const detected = campusOfBatch(draftBatch) ?? modalCampus;
    setCampus(detected);
    setOpen(false);
    toast.success(`Batch ${draftBatch} loaded`, `${stamped.length} weekly classes (Sector ${detected}).`);
  };

  return (
    <>
      <button
        type="button"
        className="tt-batch-pill"
        onClick={() => {
          const initialCampus = campusOfBatch(savedBatch) ?? campus;
          setModalCampus(initialCampus);
          setPickedGroup('ALL');
          setDraftBatch(savedBatch);
          setSearch('');
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Layers3 size={13} aria-hidden="true" />
        <span>{slots.length > 0 ? `Sem 2 · ${savedBatch}` : 'Pick Batch'}</span>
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
                  <p className="tt-modal-sub">B.Tech II Sem (Even 2027) · Sector {modalCampus}</p>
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
                  onClick={() => {
                    setModalCampus(c);
                    setPickedGroup('ALL');
                    const nextList = officialBatches(c);
                    if (!nextList.includes(draftBatch) && nextList.length) {
                      setDraftBatch(nextList[0]);
                    }
                  }}
                >
                  Sector {c} ({officialBatches(c).length})
                </button>
              ))}
            </div>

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
                placeholder={modalCampus === '128' ? 'Find batch (e.g. E1, F10, F28)…' : 'Find batch (e.g. A17, B7, C2)…'}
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
                Load Batch {draftBatch}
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
  const [savedBatch, setSavedBatch] = useLocalStorageState<string>(
    PRESET_BATCH_KEY,
    initialBatch && officialBatchSummary(initialBatch) ? initialBatch : 'B1',
    isBatchString,
  );
  const groups = useMemo(() => officialBatchGroups(campus), [campus]);
  const allBatches = useMemo(() => officialBatches(campus), [campus]);
  const [selectedBatch, setSelectedBatch] = useState<string>(allBatches.includes(savedBatch) ? savedBatch : allBatches[0]);

  const applyBatch = (batch: string) => {
    const preset = officialBatchTimetable(batch, campus) ?? officialBatchTimetable(batch);
    if (!preset) return;
    const stamped = preset.map(slot => ({ ...slot, id: newId() }));
    setSlots(stamped);
    setSavedBatch(batch);
    toast.success(`Batch ${batch} loaded`, `${stamped.length} weekly classes (Sector ${campus}).`);
  };

  if (compact) {
    return (
      <div className="batch-offer is-ready" aria-label="Official Even 2027 batch preset">
        <p className="batch-offer-title">
          <Layers3 size={16} aria-hidden="true" />
          <strong>Official B.Tech II Sem (Even 2027)</strong>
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
              const list = officialBatches(next);
              if (list.length) setSelectedBatch(list[0]);
            }}
          >
            <option value="62">Sector 62</option>
            <option value="128">Sector 128</option>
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
