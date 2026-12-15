'use client';

import {
  CalendarCheck,
  CalendarPlus,
  Compass,
  Download,
  Filter,
  Flame,
  Globe2,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { buildHackathonsIcs } from '@/lib/hackathon-ics';
import { useLocalStorageState } from '@/lib/use-local-storage';
import {
  DEFAULT_HACKATHON_FILTERS,
  DEFAULT_LOCATION_PREFS,
  SEED_HACKATHONS,
  daysUntilDate,
  filterHackathons,
  getTabCounts,
  isNationalCategory,
  sortHackathons,
  type HackathonFilters,
  type HackathonItem,
  type HackathonLevel,
  type HackathonMode,
  type LocationTab,
  type ParticipationStatus,
  type StudentLocationPrefs,
} from '@/lib/hackathons';
import { HackathonCard } from './hackathon-card';
import { HackathonEditorModal } from './hackathon-editor-modal';
import './hackathon-hub.css';

const STORAGE_ITEMS_KEY = 'jiit_hackathon_hub_items_v1';
const STORAGE_PREFS_KEY = 'jiit_hackathon_hub_prefs_v1';

const QUICK_CITIES = ['Noida', 'New Delhi', 'Lucknow', 'Jaipur', 'Mumbai', 'Bengaluru'];

function downloadBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function isHackathonList(value: unknown): value is HackathonItem[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as HackathonItem).id === 'string' &&
        typeof (entry as HackathonItem).title === 'string',
    )
  );
}

function isLocationPrefs(value: unknown): value is StudentLocationPrefs {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StudentLocationPrefs>;
  return (
    (candidate.campus === 'Sector 62' || candidate.campus === 'Sector 128') &&
    typeof candidate.preferredCity === 'string'
  );
}

export function HackathonDashboard({ externalQuery = '' }: { externalQuery?: string }) {
  const [items, setItems] = useLocalStorageState<HackathonItem[]>(
    STORAGE_ITEMS_KEY,
    SEED_HACKATHONS,
    isHackathonList,
  );
  const [prefs, setPrefs] = useLocalStorageState<StudentLocationPrefs>(
    STORAGE_PREFS_KEY,
    DEFAULT_LOCATION_PREFS,
    isLocationPrefs,
  );

  const [filters, setFilters] = useState<HackathonFilters>(DEFAULT_HACKATHON_FILTERS);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<HackathonItem | null>(null);
  const [notice, setNotice] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const combinedQuery = useMemo(() => {
    const localQ = filters.query.trim();
    const navQ = externalQuery.trim();
    if (localQ && navQ && localQ.toLowerCase() !== navQ.toLowerCase()) {
      return `${localQ} ${navQ}`;
    }
    return localQ || navQ;
  }, [filters.query, externalQuery]);

  const effectiveFilters = useMemo<HackathonFilters>(
    () => ({
      ...filters,
      query: combinedQuery,
    }),
    [filters, combinedQuery],
  );

  const tabCounts = useMemo(
    () => getTabCounts(items, effectiveFilters, prefs),
    [items, effectiveFilters, prefs],
  );

  const visibleItems = useMemo(() => {
    const filtered = filterHackathons(items, effectiveFilters, prefs);
    return sortHackathons(filtered);
  }, [items, effectiveFilters, prefs]);

  const hasActiveFilters = useMemo(
    () =>
      filters.tab !== 'ALL' ||
      filters.query.trim().length > 0 ||
      filters.level !== 'ALL' ||
      filters.mode !== 'ALL' ||
      filters.status !== 'ALL' ||
      filters.cityFilter.trim().length > 0 ||
      filters.onlyOpenDeadlines,
    [filters],
  );

  const stats = useMemo(() => {
    const nationalCount = items.filter((i) => isNationalCategory(i)).length;
    const activeCount = items.filter((i) => {
      const days = daysUntilDate(i.registrationDeadline);
      return days === null || days >= 0;
    }).length;
    const committedCount = items.filter(
      (i) => i.status === 'FORMING_TEAM' || i.status === 'REGISTERED' || i.status === 'SUBMITTED',
    ).length;
    return {
      total: items.length,
      nationalCount,
      activeCount,
      committedCount,
    };
  }, [items]);

  function showNotice(text: string) {
    setNotice(text);
    setTimeout(() => {
      setNotice((current) => (current === text ? '' : current));
    }, 3000);
  }

  function handleClearFilters() {
    setFilters(DEFAULT_HACKATHON_FILTERS);
  }

  function handleSaveHackathon(saved: HackathonItem) {
    setItems((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      if (exists) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
    setModalOpen(false);
    setEditingItem(null);
    showNotice(`Saved "${saved.title}".`);
  }

  function handleTogglePin(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item)),
    );
  }

  function handleStatusChange(id: string, status: ParticipationStatus) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  }

  function handleDelete(id: string) {
    const target = items.find((item) => item.id === id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (target) showNotice(`Removed "${target.title}".`);
  }

  function handleResetCurated() {
    setItems((prev) => {
      const customOnly = prev.filter((item) => item.isCustom);
      return [...customOnly, ...SEED_HACKATHONS];
    });
    showNotice('Restored curated national & campus hackathons (custom entries kept).');
  }

  function handleExportJson() {
    downloadBlob(
      'jiit-hackathons.json',
      JSON.stringify(items, null, 2),
      'application/json;charset=utf-8',
    );
    showNotice('Exported your hackathon list as JSON.');
  }

  function handleExportVisibleIcs() {
    const target = visibleItems.length > 0 ? visibleItems : items;
    const ics = buildHackathonsIcs(target);
    downloadBlob('jiit-hackathons.ics', ics, 'text/calendar;charset=utf-8');
    showNotice(`Exported ${target.length} hackathon(s) to .ics calendar.`);
  }

  function handleExportSingleIcs(item: HackathonItem) {
    const ics = buildHackathonsIcs([item]);
    const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    downloadBlob(`${slug || 'hackathon'}.ics`, ics, 'text/calendar;charset=utf-8');
    showNotice(`Exported "${item.title}" to .ics calendar.`);
  }

  function handleImportJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('Invalid list');
        const valid = parsed.filter(
          (entry) => entry && typeof entry.id === 'string' && typeof entry.title === 'string',
        ) as HackathonItem[];
        if (valid.length === 0) throw new Error('Empty list');
        setItems(valid);
        showNotice(`Imported ${valid.length} hackathons.`);
      } catch {
        showNotice('Could not import JSON. Make sure it is an exported hackathon file.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  const tabs: { id: LocationTab; label: string; count: number }[] = [
    { id: 'ALL', label: 'All Hackathons', count: tabCounts.ALL },
    { id: 'NEAR_COLLEGE', label: 'Near College (JIIT / NCR)', count: tabCounts.NEAR_COLLEGE },
    {
      id: 'MY_CITY',
      label: `My City (${prefs.preferredCity || 'Set City'})`,
      count: tabCounts.MY_CITY,
    },
    { id: 'OTHER_CITIES', label: 'Other Cities', count: tabCounts.OTHER_CITIES },
    { id: 'ONLINE_NATIONAL', label: 'National Hackathons', count: tabCounts.ONLINE_NATIONAL },
    { id: 'SHORTLISTED', label: 'My Shortlist', count: tabCounts.SHORTLISTED },
  ];

  return (
    <section className="jt-hack-shell" aria-label="Hackathons">
      <header className="jt-hack-hero">
        <div className="jt-hack-hero-top">
          <div>
            <div className="jt-hack-title-wrap">
              <div className="jt-hack-title-icon" aria-hidden="true">
                <Trophy size={24} />
              </div>
              <h1>Hackathons</h1>
            </div>
            <p className="jt-hack-subtitle">
              Track National Hackathons (SIH, IITs, corporate challenges), JIIT Sector 62/128
              campus sprints, Delhi-NCR events, and outstation cities.
            </p>
          </div>

          <div className="jt-hack-hero-actions">
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className="jt-hack-btn-primary"
            >
              <Plus size={16} />
              Add Hackathon
            </button>
            <button
              type="button"
              onClick={handleExportVisibleIcs}
              className="jt-hack-btn-glass"
            >
              <CalendarPlus size={16} />
              Export .ICS
            </button>
          </div>
        </div>

        <div className="jt-hack-kpi-grid">
          <div className="jt-hack-kpi jt-hack-kpi-mint">
            <div className="jt-hack-kpi-head">
              <div className="jt-hack-kpi-icon" aria-hidden="true">
                <Trophy size={17} />
              </div>
            </div>
            <p className="jt-hack-kpi-label">Tracked Hackathons</p>
            <p className="jt-hack-kpi-value">{stats.total}</p>
          </div>

          <div className="jt-hack-kpi jt-hack-kpi-ice">
            <div className="jt-hack-kpi-head">
              <div className="jt-hack-kpi-icon" aria-hidden="true">
                <CalendarCheck size={17} />
              </div>
            </div>
            <p className="jt-hack-kpi-label">Open Deadlines</p>
            <p className="jt-hack-kpi-value">{stats.activeCount}</p>
          </div>

          <div className="jt-hack-kpi jt-hack-kpi-lavender">
            <div className="jt-hack-kpi-head">
              <div className="jt-hack-kpi-icon" aria-hidden="true">
                <Flame size={17} />
              </div>
            </div>
            <p className="jt-hack-kpi-label">National Hackathons</p>
            <p className="jt-hack-kpi-value">{stats.nationalCount}</p>
          </div>

          <div className="jt-hack-kpi jt-hack-kpi-aqua">
            <div className="jt-hack-kpi-head">
              <div className="jt-hack-kpi-icon" aria-hidden="true">
                <Users size={17} />
              </div>
            </div>
            <p className="jt-hack-kpi-label">Team Forming / Registered</p>
            <p className="jt-hack-kpi-value">{stats.committedCount}</p>
          </div>
        </div>
      </header>

      {notice && (
        <div role="status" className="jt-hack-notice">
          {notice}
        </div>
      )}

      <section aria-label="Campus and city preferences" className="jt-hack-panel">
        <div className="jt-hack-prefs-row">
          <div className="jt-hack-prefs-group">
            <span className="jt-hack-label-inline">
              <Compass size={16} />
              Your JIIT Campus:
            </span>
            <div className="jt-hack-segmented">
              {(['Sector 62', 'Sector 128'] as const).map((campusOption) => (
                <button
                  key={campusOption}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, campus: campusOption }))}
                  className={prefs.campus === campusOption ? 'active' : ''}
                >
                  {campusOption}
                </button>
              ))}
            </div>
          </div>

          <div className="jt-hack-prefs-group">
            <label className="jt-hack-label-inline">
              <MapPin size={16} />
              <span>My Preferred City:</span>
              <input
                type="text"
                value={prefs.preferredCity}
                onChange={(e) => setPrefs((p) => ({ ...p, preferredCity: e.target.value }))}
                placeholder="Type any city..."
                className="jt-hack-input"
              />
            </label>
            <div className="jt-hack-city-pills">
              {QUICK_CITIES.map((cityName) => (
                <button
                  key={cityName}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, preferredCity: cityName }))}
                  className={`jt-hack-chip${
                    prefs.preferredCity.trim().toLowerCase() === cityName.toLowerCase()
                      ? ' active'
                      : ''
                  }`}
                >
                  {cityName}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <nav aria-label="Hackathon categories" className="jt-hack-tabs">
        {tabs.map((tab) => {
          const active = filters.tab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, tab: tab.id }))}
              className={`jt-hack-tab${active ? ' active' : ''}`}
            >
              <span>{tab.label}</span>
              <span className="jt-hack-tab-count">{tab.count}</span>
            </button>
          );
        })}
      </nav>

      <section className="jt-hack-panel jt-hack-filter-bar" aria-label="Search and filters">
        <div className="jt-hack-filter-controls">
          <div className="jt-hack-search-wrap">
            <Search size={15} />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              placeholder="Search SIH, AI/ML, Noida, Mumbai, Flipkart..."
              className="jt-hack-input"
            />
          </div>

          <span className="jt-hack-label-inline" aria-hidden="true">
            <Filter size={14} />
          </span>

          <select
            aria-label="Filter by hackathon level"
            value={filters.level}
            onChange={(e) =>
              setFilters((f) => ({ ...f, level: e.target.value as HackathonLevel | 'ALL' }))
            }
            className="jt-hack-select"
          >
            <option value="ALL">All Levels</option>
            <option value="NATIONAL">National Hackathon</option>
            <option value="COLLEGE">JIIT College</option>
            <option value="REGIONAL">Regional</option>
            <option value="CORPORATE">Corporate</option>
          </select>

          <select
            aria-label="Filter by mode"
            value={filters.mode}
            onChange={(e) =>
              setFilters((f) => ({ ...f, mode: e.target.value as HackathonMode | 'ALL' }))
            }
            className="jt-hack-select"
          >
            <option value="ALL">All Modes</option>
            <option value="OFFLINE">Offline</option>
            <option value="ONLINE">Online</option>
            <option value="HYBRID">Hybrid</option>
          </select>

          <select
            aria-label="Filter by participation status"
            value={filters.status}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                status: e.target.value as ParticipationStatus | 'ALL',
              }))
            }
            className="jt-hack-select"
          >
            <option value="ALL">All Statuses</option>
            <option value="EXPLORING">Exploring</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="FORMING_TEAM">Forming Team</option>
            <option value="REGISTERED">Registered</option>
            <option value="SUBMITTED">Submitted</option>
          </select>

          <input
            type="text"
            aria-label="Filter by specific city"
            value={filters.cityFilter}
            onChange={(e) => setFilters((f) => ({ ...f, cityFilter: e.target.value }))}
            placeholder="Filter city (NCR, Mumbai)"
            className="jt-hack-input jt-hack-city-input"
          />

          <label className="jt-hack-toggle-pill">
            <input
              type="checkbox"
              checked={filters.onlyOpenDeadlines}
              onChange={(e) =>
                setFilters((f) => ({ ...f, onlyOpenDeadlines: e.target.checked }))
              }
            />
            Open only
          </label>
        </div>

        <div className="jt-hack-filter-footer">
          <span className="jt-hack-filter-status" role="status">
            Showing {visibleItems.length} of {items.length} hackathons
            {externalQuery.trim() ? ` · Top search: "${externalQuery.trim()}"` : ''}
          </span>

          <div className="jt-hack-action-row">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="jt-hack-btn-soft jt-hack-btn-clear"
              >
                <X size={13} />
                Clear Filters
              </button>
            )}
            <button type="button" onClick={handleExportJson} className="jt-hack-btn-soft">
              <Download size={13} />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="jt-hack-btn-soft"
            >
              <Upload size={13} />
              Import JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              hidden
            />
            <button
              type="button"
              onClick={handleResetCurated}
              className="jt-hack-btn-soft"
              title="Restore default national and campus hackathons without removing your custom additions"
            >
              <RotateCcw size={13} />
              Reset Defaults
            </button>
          </div>
        </div>
      </section>

      {visibleItems.length > 0 ? (
        <section aria-label="Hackathon cards" className="jt-hack-cards-grid">
          {visibleItems.map((item) => (
            <HackathonCard
              key={item.id}
              item={item}
              campus={prefs.campus}
              onTogglePin={handleTogglePin}
              onStatusChange={handleStatusChange}
              onEdit={(target) => {
                setEditingItem(target);
                setModalOpen(true);
              }}
              onDelete={handleDelete}
              onExportIcs={handleExportSingleIcs}
            />
          ))}
        </section>
      ) : (
        <div className="jt-hack-empty">
          <Globe2 size={32} />
          <h2>No matching hackathons</h2>
          <p>
            Try clearing active filters, switching location categories, or adding a new hackathon.
          </p>
          <div className="jt-hack-empty-actions">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="jt-hack-btn-soft jt-hack-btn-clear"
              >
                <X size={14} />
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className="jt-hack-btn-primary"
            >
              <Plus size={15} />
              Add Hackathon Here
            </button>
          </div>
        </div>
      )}

      <footer className="jt-hack-footnote">
        Dates and details shown in the default seed list are student-editable planning entries.
        Always verify official registration deadlines and problem statements on SIH, Devfolio,
        Unstop, or JIIT SPOC notices. Changes are saved automatically in your browser.
      </footer>

      {modalOpen && (
        <HackathonEditorModal
          initialItem={editingItem}
          onClose={() => {
            setModalOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSaveHackathon}
        />
      )}
    </section>
  );
}
