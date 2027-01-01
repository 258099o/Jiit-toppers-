'use client';

import { useSingleAction } from '@/components/use-single-action';
import { failureText } from '@/lib/client/api-errors.mjs';
import {
  Award,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Filter,
  Flame,
  Globe2,
  KeyRound,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buildHackathonsIcs } from '@/lib/hackathon-ics';
import { dedupeHackathons } from '@/lib/hackathon-dedupe.mjs';
import type { StoredHackathonRecord } from '@/lib/hackathon-moderation';
import type { ValidatedHackathonPayload } from '@/lib/hackathon-validation';
import { useLocalStorageState } from '@/lib/use-local-storage';
import {
  DEFAULT_HACKATHON_FILTERS,
  DEFAULT_LOCATION_PREFS,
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
import { SkeletonCard } from './ui/display';
import { useDebouncedValue } from './ui/use-debounced-value';
import { useEarlyTyping } from './ui/use-early-typing';
import { HackathonCard } from './hackathon-card';
import { messageFor, request } from '@/lib/client/request';
import dynamic from 'next/dynamic';

// The editor opens on a click, so its code is fetched only then.
const HackathonEditorModal = dynamic(() => import('./hackathon-editor-modal').then(mod => mod.HackathonEditorModal));
import './hackathon-hub.css';

const STORAGE_PREFS_KEY = 'jiit_hackathon_hub_prefs_v1';
const STORAGE_PERSONAL_KEY = 'jiit_hackathon_personal_v1';
const QUICK_CITIES = ['Noida', 'New Delhi', 'Lucknow', 'Jaipur', 'Mumbai', 'Bengaluru'];

type PersonalBookmark = { pinned?: boolean; status?: ParticipationStatus };
type PersonalMap = Record<string, PersonalBookmark>;

function downloadBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function isLocationPrefs(value: unknown): value is StudentLocationPrefs {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StudentLocationPrefs>;
  return (
    (candidate.campus === 'Sector 62' || candidate.campus === 'Sector 128') &&
    typeof candidate.preferredCity === 'string'
  );
}

function isPersonalMap(value: unknown): value is PersonalMap {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

const LOAD_FAILED = 'Could not load verified hackathons from server.';

export function HackathonDashboard({ externalQuery = '' }: { externalQuery?: string }) {
  const [serverItems, setServerItems] = useState<HackathonItem[]>([]);
  const [pendingRequests, setPendingRequests] = useState<StoredHackathonRecord[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminAuthConfigured, setAdminAuthConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [prefs, setPrefs] = useLocalStorageState<StudentLocationPrefs>(
    STORAGE_PREFS_KEY,
    DEFAULT_LOCATION_PREFS,
    isLocationPrefs,
  );
  const [personalMap, setPersonalMap] = useLocalStorageState<PersonalMap>(
    STORAGE_PERSONAL_KEY,
    {},
    isPersonalMap,
  );

  const [filters, setFilters] = useState<HackathonFilters>(DEFAULT_HACKATHON_FILTERS);
  const queryField = useEarlyTyping(filters.query, query => setFilters(f => ({ ...f, query })));
  const [modalMode, setModalMode] = useState<'STUDENT_REQUEST' | 'ADMIN_EDIT' | 'ADMIN_APPROVE' | null>(
    null,
  );
  const [editingItem, setEditingItem] = useState<HackathonItem | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const { busy: adminBusy, run: runAdmin } = useSingleAction();
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const submissionIdempotency = useRef<{ fingerprint: string; key: string } | null>(null);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    setTimeout(() => {
      setNotice((current) => (current === text ? '' : current));
    }, 4500);
  }, []);

  const applySnapshot = useCallback(
    (data: {
      hackathons: HackathonItem[];
      isAdmin: boolean;
      adminAuthConfigured: boolean;
      pendingRequests: StoredHackathonRecord[];
    }) => {
      setServerItems(data.hackathons ?? []);
      setIsAdmin(Boolean(data.isAdmin));
      setAdminAuthConfigured(Boolean(data.adminAuthConfigured));
      setPendingRequests(data.pendingRequests ?? []);
      setLoadError('');
    },
    [],
  );

  const fetchHackathons = useCallback(async () => {
    try {
      const response = await fetch('/api/hackathons', { cache: 'no-store' });
      if (!response.ok) { setLoadError(await failureText(response, LOAD_FAILED)); return; }
      const data = (await response.json()) as {
        hackathons: HackathonItem[];
        isAdmin: boolean;
        adminAuthConfigured: boolean;
        pendingRequests: StoredHackathonRecord[];
      };
      applySnapshot(data);
    } catch {
      setLoadError(LOAD_FAILED);
    } finally {
      setLoading(false);
    }
  }, [applySnapshot]);

  useEffect(() => {
    let active = true;
    fetch('/api/hackathons', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) {
          const message = await failureText(response, LOAD_FAILED);
          if (active) setLoadError(message);
          return null;
        }
        return (await response.json()) as {
          hackathons: HackathonItem[];
          isAdmin: boolean;
          adminAuthConfigured: boolean;
          pendingRequests: StoredHackathonRecord[];
        };
      })
      .then((data) => {
        if (active && data) applySnapshot(data);
      })
      .catch(() => {
        if (active) setLoadError(LOAD_FAILED);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  // Merge server-verified catalog with the user's private local shortlist/status bookmarks
  const items = useMemo(
    () =>
      dedupeHackathons(serverItems).map((item) => {
        const personal = personalMap[item.id];
        return {
          ...item,
          pinned: personal?.pinned ?? item.pinned,
          status: personal?.status ?? item.status,
        };
      }),
    [serverItems, personalMap],
  );

  const debouncedLocalQuery = useDebouncedValue(filters.query, 200);
  const debouncedCityFilter = useDebouncedValue(filters.cityFilter, 200);

  const combinedQuery = useMemo(() => {
    const localQ = debouncedLocalQuery.trim();
    const navQ = externalQuery.trim();
    if (localQ && navQ && localQ.toLowerCase() !== navQ.toLowerCase()) {
      return `${localQ} ${navQ}`;
    }
    return localQ || navQ;
  }, [debouncedLocalQuery, externalQuery]);

  const effectiveFilters = useMemo<HackathonFilters>(
    () => ({
      ...filters,
      query: combinedQuery,
      cityFilter: debouncedCityFilter,
    }),
    [filters, combinedQuery, debouncedCityFilter],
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

  function handleClearFilters() {
    setFilters(DEFAULT_HACKATHON_FILTERS);
  }

  function handleTogglePin(id: string) {
    setPersonalMap((prev) => ({
      ...prev,
      [id]: { ...prev[id], pinned: !(prev[id]?.pinned ?? false) },
    }));
  }

  function handleStatusChange(id: string, status: ParticipationStatus) {
    setPersonalMap((prev) => ({
      ...prev,
      [id]: { ...prev[id], status },
    }));
  }

  async function handleModalSubmit(
    payload: ValidatedHackathonPayload,
  ): Promise<{ ok: boolean; error?: string }> {
    if (modalMode === 'STUDENT_REQUEST') {
      const fingerprint = JSON.stringify(payload);
      if (submissionIdempotency.current?.fingerprint !== fingerprint) {
        submissionIdempotency.current = { fingerprint, key: crypto.randomUUID() };
      }
      const res = await request<{ message?: string }>('/api/hackathons', {
        method: 'POST',
        body: payload,
        idempotencyKey: submissionIdempotency.current.key,
      });
      if (!res.ok) {
        return { ok: false, error: res.message ?? messageFor(res) };
      }
      submissionIdempotency.current = null;
      setModalMode(null);
      setEditingItem(null);
      showNotice(
        res.data.message ||
          'Request sent to Admin for verification. It will show after Admin approval.',
      );
      await fetchHackathons();
      return { ok: true };
    }

    if (!editingItem) return { ok: false, error: 'Missing target hackathon.' };
    const action = modalMode === 'ADMIN_APPROVE' ? 'APPROVE' : 'UPDATE';
    const res = await request(`/api/hackathons/${encodeURIComponent(editingItem.id)}`, { method: 'PATCH', body: { action, updates: payload } });
    if (!res.ok) {
      return { ok: false, error: res.message ?? messageFor(res) };
    }
    setModalMode(null);
    setEditingItem(null);
    showNotice(action === 'APPROVE' ? 'Verified and published hackathon.' : 'Updated hackathon.');
    await fetchHackathons();
    return { ok: true };
  }

  async function handleAdminQuickAction(id: string, action: 'APPROVE' | 'REJECT') {
    const res = await request(`/api/hackathons/${encodeURIComponent(id)}`, { method: 'PATCH', body: { action } });
    if (!res.ok) {
      showNotice(res.message ?? messageFor(res));
      return;
    }
    showNotice(
      action === 'APPROVE'
        ? 'Hackathon verified and published to dashboard.'
        : 'Request rejected.',
    );
    await fetchHackathons();
  }

  async function handleAdminDelete(id: string) {
    const res = await request(`/api/hackathons/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      showNotice(res.status === 401 || res.status === 403 ? 'Only Admin can delete hackathons.' : messageFor(res));
      return;
    }
    showNotice('Deleted hackathon entry.');
    await fetchHackathons();
  }

  async function handleAdminSignIn() {
    setAdminLoginError('');
    const res = await request('/api/hackathons/admin-session', { method: 'POST', body: { adminKey: adminKeyInput } });
    if (!res.ok) {
      setAdminLoginError(res.message ?? messageFor(res));
      return;
    }
    setAdminKeyInput('');
    setAdminModalOpen(false);
    showNotice('Admin moderation session active.');
    await fetchHackathons();
  }

  async function handleAdminSignOut() {
    await request('/api/hackathons/admin-session', { method: 'DELETE' });
    setIsAdmin(false);
    setPendingRequests([]);
    showNotice('Signed out of Admin mode.');
    await fetchHackathons();
  }

  async function handleSyncFeeds() {
    setSyncing(true);
    try {
      const res = await request<{
        addedCount: number;
        skippedCount: number;
        liveSuccess: boolean;
        throttled?: boolean;
        sources?: { devfolio: number; unstop: number; snapshot: number };
        hackathons: HackathonItem[];
        isAdmin: boolean;
        pendingRequests: StoredHackathonRecord[];
      }>('/api/hackathons/sync', { method: 'POST' });

      if (!res.ok) {
        showNotice(res.message ?? messageFor(res));
        return;
      }

      setServerItems(res.data.hackathons ?? []);
      if (res.data.isAdmin) {
        setPendingRequests(res.data.pendingRequests ?? []);
      }

      if (res.data.throttled) {
        showNotice('Feed already synced seconds ago. Showing latest classified hackathons.');
      } else if (res.data.addedCount > 0) {
        showNotice(
          `Auto-added & classified ${res.data.addedCount} new hackathon(s)${res.data.liveSuccess ? ' from live Devfolio & Unstop feeds' : ' from verified feed'}.`,
        );
      } else {
        showNotice(
          res.data.liveSuccess
            ? `Synced Devfolio (${res.data.sources?.devfolio ?? 0}) & Unstop (${res.data.sources?.unstop ?? 0}) — all upcoming events are already up to date.`
            : 'Checked feed — all upcoming hackathons are already up to date.',
        );
      }
    } finally {
      setSyncing(false);
    }
  }

  function handleExportJson() {
    downloadBlob(
      'jiit-hackathons.json',
      JSON.stringify(items, null, 2),
      'application/json;charset=utf-8',
    );
    showNotice('Exported verified hackathon list as JSON.');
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
            <p className="jt-hack-subtitle">
              Major upcoming hackathons auto-synced and classified from Devfolio &amp; Unstop, plus
              student submissions reviewed by Admin. Finished events are automatically removed after
              their end date.
            </p>
          </div>

          <div className="jt-hack-hero-actions">
            {isAdmin && (
              <button
                type="button"
                onClick={() => void handleSyncFeeds()}
                disabled={syncing}
                className="jt-hack-btn-glass"
                title="Fetch latest upcoming Devfolio & Unstop hackathons and auto-classify them"
              >
                <RefreshCw size={15} className={syncing ? 'spin' : undefined} />
                {syncing ? 'Syncing…' : 'Sync Major Feeds'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalMode('STUDENT_REQUEST');
              }}
              className="jt-hack-btn-primary"
            >
              <Plus size={16} />
              Request Hackathon
            </button>
            <button
              type="button"
              onClick={handleExportVisibleIcs}
              className="jt-hack-btn-glass"
            >
              <CalendarPlus size={16} />
              Export .ICS
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={handleAdminSignOut}
                className="jt-hack-btn-glass"
                title="Sign out of Admin moderation"
              >
                <LogOut size={15} />
                Admin Active
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAdminLoginError('');
                  setAdminModalOpen(true);
                }}
                className="jt-hack-btn-glass"
              >
                <KeyRound size={15} />
                Admin
              </button>
            )}
          </div>
        </div>

        <div className="jt-hack-kpi-grid">
          <div className="jt-hack-kpi jt-hack-kpi-mint">
            <div className="jt-hack-kpi-head">
              <div className="jt-hack-kpi-icon" aria-hidden="true">
                <Trophy size={17} />
              </div>
            </div>
            <p className="jt-hack-kpi-label">Verified Hackathons</p>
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
            <p className="jt-hack-kpi-label">My Shortlist / Teams</p>
            <p className="jt-hack-kpi-value">{stats.committedCount}</p>
          </div>
        </div>
      </header>

      {notice && (
        <div role="status" className="jt-hack-notice">
          {notice}
        </div>
      )}

      {loadError && (
        <div role="alert" className="jt-hack-modal-error" style={{ marginTop: 14 }}>
          {loadError}
        </div>
      )}

      <div className="jt-hack-contrib-banner">
        <div className="jt-hack-contrib-copy">
          <Award size={18} aria-hidden="true" />
          <span>
            Know a verified hackathon? Suggest it — once Admin verifies it,{' '}
            <strong>your name is shown on your suggested hackathon card</strong>!
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setModalMode('STUDENT_REQUEST');
          }}
          className="jt-hack-btn-soft"
        >
          <Plus size={13} />
          Suggest &amp; Get Credited
        </button>
      </div>

      {isAdmin && (
        <section className="jt-hack-admin-queue" aria-label="Admin verification queue">
          <div className="jt-hack-admin-head">
            <div>
              <h2>
                <ShieldCheck
                  size={18}
                  style={{ display: 'inline', marginRight: 7, verticalAlign: '-3px' }}
                />
                Admin Verification Queue ({pendingRequests.length})
              </h2>
              <p>
                Nothing is published automatically. Inspect details and URL checks before approving.
              </p>
            </div>
          </div>

          {pendingRequests.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>
              No pending hackathon requests right now.
            </p>
          ) : (
            <div className="jt-hack-queue-list">
              {pendingRequests.map((req) => (
                <article key={req.id} className="jt-hack-queue-card">
                  <div className="jt-hack-queue-top">
                    <div>
                      <div className="jt-hack-badges">
                        <span
                          className={`jt-hack-badge ${
                            req.sourceKind === 'SYSTEM_REQUEST'
                              ? 'jt-hack-badge-system'
                              : 'jt-hack-badge-regional'
                          }`}
                        >
                          {req.sourceKind === 'SYSTEM_REQUEST'
                            ? 'System Request'
                            : 'Student Request'}
                        </span>
                        <span
                          className={`jt-hack-badge ${
                            req.urlCheckStatus === 'VERIFIED_REACHABLE'
                              ? 'jt-hack-badge-verified'
                              : 'jt-hack-badge-warn'
                          }`}
                        >
                          {req.urlCheckStatus}
                        </span>
                        <span className="jt-hack-badge jt-hack-badge-mode">{req.level}</span>
                        <span className="jt-hack-badge jt-hack-badge-mode">{req.mode}</span>
                      </div>
                      <h3>{req.title}</h3>
                      <p className="jt-hack-org">
                        {req.organizer} · {req.city}, {req.state} · Submitted by:{' '}
                        {req.submittedByName || 'Student'}
                      </p>
                    </div>

                    <a
                      href={req.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jt-hack-open-link"
                    >
                      Verify URL
                      <ExternalLink size={12} />
                    </a>
                  </div>

                  <p className="jt-hack-desc" style={{ marginBottom: 8 }}>
                    {req.description}
                  </p>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
                    Reg: {req.registrationDeadline} · Event: {req.eventStartDate} to{' '}
                    {req.eventEndDate} · Team: {req.teamMin}-{req.teamMax} · Prize: {req.prizePool}
                  </p>

                  <div className="jt-hack-queue-actions">
                    <button
                      type="button"
                        disabled={adminBusy}
                        onClick={() => void runAdmin(() => handleAdminQuickAction(req.id, 'APPROVE'))}
                      className="jt-hack-btn-approve"
                    >
                      <CheckCircle2 size={14} />
                      Verify &amp; Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(req);
                        setModalMode('ADMIN_APPROVE');
                      }}
                      className="jt-hack-btn-soft"
                    >
                      <Pencil size={13} />
                      Edit &amp; Approve
                    </button>
                    <button
                      type="button"
                        disabled={adminBusy}
                        onClick={() => void runAdmin(() => handleAdminQuickAction(req.id, 'REJECT'))}
                      className="jt-hack-btn-reject"
                    >
                      <XCircle size={14} />
                      Reject
                    </button>
                    <button
                      type="button"
                        disabled={adminBusy}
                        onClick={() => void runAdmin(() => handleAdminDelete(req.id))}
                      className="jt-hack-btn-soft"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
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
              ref={queryField}
              type="search"
              aria-label="Search hackathons"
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
            Showing {visibleItems.length} of {items.length} verified hackathons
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
          </div>
        </div>
      </section>

      {loading ? (
        <div className="grid grid-2" role="status" aria-label="Loading verified hackathons">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : visibleItems.length > 0 ? (
        <section aria-label="Hackathon cards" className="jt-hack-cards-grid">
          {visibleItems.map((item) => (
            <HackathonCard
              key={item.id}
              item={item}
              campus={prefs.campus}
              isAdmin={isAdmin}
              onTogglePin={handleTogglePin}
              onStatusChange={handleStatusChange}
              onEdit={
                isAdmin
                  ? (target) => {
                      setEditingItem(target);
                      setModalMode('ADMIN_EDIT');
                    }
                  : undefined
              }
              onDelete={isAdmin ? handleAdminDelete : undefined}
              onExportIcs={handleExportSingleIcs}
            />
          ))}
        </section>
      ) : (
        <div className="jt-hack-empty">
          <Globe2 size={32} />
          <h2>No matching hackathons</h2>
          <p>
            Try clearing active filters, switching categories, or requesting a new hackathon for
            Admin review.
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
                setModalMode('STUDENT_REQUEST');
              }}
              className="jt-hack-btn-primary"
            >
              <Plus size={15} />
              Request Hackathon
            </button>
          </div>
        </div>
      )}

      <footer className="jt-hack-footnote">
        Major upcoming hackathons are auto-discovered and classified from Devfolio &amp; Unstop.
        Student-submitted links still go to Admin verification before publishing, and completed
        hackathons are automatically deleted after their end date.
      </footer>

      {modalMode && (
        <HackathonEditorModal
          modeType={modalMode}
          initialItem={editingItem}
          onClose={() => {
            setModalMode(null);
            setEditingItem(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}

      {adminModalOpen && (
        <div
          className="jt-hack-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-login-title"
        >
          <div className="jt-hack-modal" style={{ maxWidth: 440 }}>
            <div className="jt-hack-modal-head">
              <div>
                <h2 id="admin-login-title">Admin Verification Access</h2>
                <p>Only Admins can verify, edit, or delete hackathons.</p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="jt-hack-icon-btn"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {adminAuthConfigured ? (
              <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void runAdmin(handleAdminSignIn); }} className="jt-hack-modal-form">
                {adminLoginError && <p className="jt-hack-modal-error" role="alert">{adminLoginError}</p>}
                <label className="jt-hack-field">
                  <span>Admin Key</span>
                  <input
                    type="password"
                    required
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    placeholder="Enter the admin key"
                    autoComplete="current-password"
                  />
                </label>
                <div className="jt-hack-modal-actions">
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="jt-hack-btn-soft"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="jt-hack-btn-primary" disabled={adminBusy}>
                    {adminBusy ? 'Checking…' : 'Unlock Admin Queue'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="jt-hack-modal-form">
                <p className="jt-hack-modal-hint">
                  <ShieldAlert
                    size={14}
                    style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }}
                  />
                  Admin sign-in needs an admin account or the site&apos;s admin key.
                </p>
                <div className="jt-hack-modal-actions">
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="jt-hack-btn-primary"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
