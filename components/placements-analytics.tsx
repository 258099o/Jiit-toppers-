'use client';

import {
  Award,
  BarChart3,
  Building2,
  CalendarRange,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  buildYearlyTrends,
  OFFICIAL_JIIT_PLACEMENT_URL,
  VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
  VERIFIED_PLACEMENT_SNAPSHOTS,
  type PlacementSeason,
  type PlacementsApiResponse,
} from '@/lib/placements-data';
import './placements-analytics.css';

function formatSyncTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Baseline';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getStatusPillText(status: string): string {
  if (status === 'LIVE_ONGOING') return 'Live Ongoing';
  if (status === 'ARCHIVED_TRACKER') return 'Batch Summary';
  if (status === 'OFFICIAL_NIRF') return 'Official NIRF';
  if (status === 'OFFICIAL_LIVE') return 'Official Live';
  return 'Official T&P';
}

const INITIAL_TRENDS = buildYearlyTrends({
  liveDatasets: VERIFIED_PLACEMENT_SNAPSHOTS,
  officialBatches: VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
});

export function PlacementsAnalytics({ externalQuery = '' }: { externalQuery?: string }) {
  const [season, setSeason] = useState<PlacementSeason>('202627');
  const [payload, setPayload] = useState<PlacementsApiResponse>(() => ({
    season: '202627',
    sourceStatus: 'SNAPSHOT_FALLBACK',
    officialStatus: 'SNAPSHOT_FALLBACK',
    autoSyncIntervalSeconds: 120,
    fetchedAt: VERIFIED_PLACEMENT_SNAPSHOTS['202627'].generatedAt,
    data: VERIFIED_PLACEMENT_SNAPSHOTS['202627'],
    officialBatches: VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
    yearlyTrends: INITIAL_TRENDS,
  }));
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [recruiterTab, setRecruiterTab] = useState<'package' | 'hires'>('package');
  const [trendMetric, setTrendMetric] = useState<'rate' | 'packages'>('rate');
  const [companyFilter, setCompanyFilter] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/placements?season=${season}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: PlacementsApiResponse | null) => {
        if (active && json?.data) {
          setPayload(json);
        }
      })
      .catch(() => undefined);

    if (!autoSync) {
      return () => {
        active = false;
      };
    }

    const intervalMs = Math.max(60, payload.autoSyncIntervalSeconds || 120) * 1000;
    const timerId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      fetch(`/api/placements?season=${season}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json: PlacementsApiResponse | null) => {
          if (active && json?.data) {
            setPayload(json);
          }
        })
        .catch(() => undefined);
    }, intervalMs);

    return () => {
      active = false;
      window.clearInterval(timerId);
    };
  }, [season, autoSync, payload.autoSyncIntervalSeconds]);

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/placements?season=${season}&refresh=1`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as PlacementsApiResponse;
        if (json?.data) setPayload(json);
      }
    } catch {
      // Keep current dataset intact
    } finally {
      setRefreshing(false);
    }
  }

  const dataset = payload.data;
  const activeOfficialBatch = useMemo(() => {
    const targetAcademicYear = season === '202627' ? '2026-27' : '2025-26';
    return (
      payload.officialBatches?.find((b) => b.academicYear === targetAcademicYear) ?? null
    );
  }, [payload.officialBatches, season]);

  const yearlyTrends = useMemo(
    () => (payload.yearlyTrends?.length ? payload.yearlyTrends : INITIAL_TRENDS),
    [payload.yearlyTrends],
  );

  const activeBranchStat = useMemo(
    () =>
      selectedBranch === 'ALL'
        ? null
        : dataset.branches.find((b) => b.branch === selectedBranch) ?? null,
    [dataset.branches, selectedBranch],
  );

  const displayRate = activeBranchStat
    ? activeBranchStat.placementPercentage
    : dataset.overview.placementPercentage;
  const displayPlaced = activeBranchStat
    ? activeBranchStat.placedStudents
    : dataset.overview.placedStudents;
  const displayTotal = activeBranchStat
    ? activeBranchStat.totalStudents
    : dataset.overview.totalStudents;
  const displayAvg = activeBranchStat
    ? activeBranchStat.averagePackageLpa
    : dataset.overview.averagePackageLpa;
  const displayMedian = activeBranchStat
    ? activeBranchStat.medianPackageLpa
    : dataset.overview.medianPackageLpa;
  const trackerHighest = activeBranchStat
    ? activeBranchStat.highestPackageLpa
    : dataset.overview.highestPackageLpa;
  const displayHighest =
    selectedBranch === 'ALL' &&
    activeOfficialBatch &&
    activeOfficialBatch.highestPackageLpa > trackerHighest
      ? activeOfficialBatch.highestPackageLpa
      : trackerHighest;
  const displayOffers = activeBranchStat
    ? activeBranchStat.totalOffers
    : dataset.overview.totalOffers;

  const maxBandStudents = Math.max(1, ...dataset.packageBands.map((b) => b.students));
  const maxTimelineOffers = Math.max(1, ...dataset.timeline.map((t) => t.offers));
  const maxTrendHighest = Math.max(1, ...yearlyTrends.map((y) => y.highestPackageLpa));

  const effectiveSearch = (companyFilter || externalQuery).trim().toLowerCase();
  const recruiters = useMemo(() => {
    const base = recruiterTab === 'package' ? dataset.topByPackage : dataset.topByHires;
    if (!effectiveSearch) return base;
    return base.filter((c) =>
      `${c.company} ${c.role}`.toLowerCase().includes(effectiveSearch),
    );
  }, [dataset.topByPackage, dataset.topByHires, recruiterTab, effectiveSearch]);

  return (
    <section className="jt-place-shell" aria-labelledby="jt-live-placements-heading">
      {/* Season & Live Source Toolbar */}
      <div className="jt-place-toolbar">
        <div className="jt-place-season-group">
          <div className="jt-place-seg" role="tablist" aria-label="Placement season">
            <button
              type="button"
              role="tab"
              aria-selected={season === '202627'}
              className={season === '202627' ? 'active' : ''}
              onClick={() => {
                setSeason('202627');
                setSelectedBranch('ALL');
              }}
            >
              2026-27 Live
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={season === '202526'}
              className={season === '202526' ? 'active' : ''}
              onClick={() => {
                setSeason('202526');
                setSelectedBranch('ALL');
              }}
            >
              2025-26 Archived
            </button>
          </div>

          <span className="jt-place-status">
            <span
              className={`jt-place-dot${payload.sourceStatus === 'LIVE' ? '' : ' fallback'}`}
              aria-hidden="true"
            />
            {payload.sourceStatus === 'LIVE' ? 'Tracker Live' : 'Tracker Baseline'}
          </span>

          <span className="jt-place-status">
            <span
              className={`jt-place-dot${payload.officialStatus === 'LIVE' ? '' : ' fallback'}`}
              aria-hidden="true"
            />
            {payload.officialStatus === 'LIVE'
              ? 'Official JIIT Synced'
              : 'Official JIIT Baseline'}
          </span>
        </div>

        <div className="jt-place-meta">
          <button
            type="button"
            className={`jt-place-btn${autoSync ? ' active-sync' : ''}`}
            aria-pressed={autoSync}
            onClick={() => setAutoSync((prev) => !prev)}
            title="Automatically re-sync placement figures every 2 minutes"
          >
            <CheckCircle2 size={13} />
            {autoSync ? 'Auto-Sync: 2m ON' : 'Auto-Sync: OFF'}
          </button>
          <button
            type="button"
            className="jt-place-btn"
            disabled={refreshing}
            onClick={() => void handleManualRefresh()}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Syncing...' : `Sync Now (${formatSyncTime(payload.fetchedAt)})`}
          </button>
          <a
            href={OFFICIAL_JIIT_PLACEMENT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="jt-place-btn"
          >
            Official JIIT T&amp;P <ExternalLink size={12} />
          </a>
          <a
            href={dataset.studentsDirectoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="jt-place-btn"
          >
            Student Search <ExternalLink size={12} />
          </a>
          <a
            href={dataset.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="jt-place-btn"
          >
            Full Tracker <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Placement Rate Hero & 4 Package KPIs */}
      <div className="jt-place-hero">
        <div className="jt-place-rate-row">
          <div>
            <span className="jt-kicker" style={{ color: 'var(--warm-text)' }}>
              {dataset.graduatingBatch.toUpperCase()} ·{' '}
              {activeBranchStat ? activeBranchStat.branch.toUpperCase() : 'ALL BRANCHES'}
            </span>
            <h2
              id="jt-live-placements-heading"
              className="jt-place-rate-value"
            >
              {displayRate}% Placed
            </h2>
            <div className="jt-place-rate-sub">
              <strong>{displayPlaced.toLocaleString()}</strong> of{' '}
              <strong>{displayTotal.toLocaleString()}</strong> students placed ·{' '}
              <strong>
                {activeBranchStat ? activeBranchStat.companies : dataset.overview.companiesHiring}
              </strong>{' '}
              hiring companies
            </div>
          </div>

          {selectedBranch !== 'ALL' ? (
            <button
              type="button"
              className="jt-place-btn"
              onClick={() => setSelectedBranch('ALL')}
            >
              Show All Branches
            </button>
          ) : null}
        </div>

        <div className="jt-place-progress-track" aria-hidden="true">
          <div
            className="jt-place-progress-fill"
            style={{ width: `${Math.min(100, Math.max(2, displayRate))}%` }}
          />
        </div>

        <div className="jt-place-kpi-grid">
          <div className="jt-place-kpi jt-place-kpi-gold">
            <div className="jt-place-kpi-label">
              <span>Highest Package</span>
              <Award size={15} aria-hidden="true" />
            </div>
            <strong className="jt-place-kpi-val">₹{displayHighest} LPA</strong>
            <span className="jt-place-kpi-note">
              {selectedBranch === 'ALL' && activeOfficialBatch
                ? `${activeOfficialBatch.highestPackageDetail}${
                    activeOfficialBatch.highestPackageLpa !== trackerHighest
                      ? ` · Tracker feed: ₹${trackerHighest} LPA (${dataset.overview.topCompanyName})`
                      : ''
                  }`
                : selectedBranch === 'ALL'
                  ? `Top offer: ${dataset.overview.topCompanyName}`
                  : `${selectedBranch} peak offer`}
            </span>
          </div>

          <div className="jt-place-kpi">
            <div className="jt-place-kpi-label">
              <span>Average Package</span>
              <TrendingUp size={15} aria-hidden="true" />
            </div>
            <strong className="jt-place-kpi-val">{displayAvg} LPA</strong>
            <span className="jt-place-kpi-note">Mean of disclosed CTCs</span>
          </div>

          <div className="jt-place-kpi">
            <div className="jt-place-kpi-label">
              <span>Median Package</span>
              <BarChart3 size={15} aria-hidden="true" />
            </div>
            <strong className="jt-place-kpi-val">{displayMedian} LPA</strong>
            <span className="jt-place-kpi-note">Middle disclosed offer</span>
          </div>

          <div className="jt-place-kpi">
            <div className="jt-place-kpi-label">
              <span>Total Offers</span>
              <Users size={15} aria-hidden="true" />
            </div>
            <strong className="jt-place-kpi-val">{displayOffers.toLocaleString()}</strong>
            <span className="jt-place-kpi-note">
              {displayPlaced.toLocaleString()} unique students
            </span>
          </div>
        </div>

        {activeOfficialBatch ? (
          <div className="jt-official-strip" aria-label="Official JIIT Training and Placement cell highlights">
            <div className="jt-official-strip-head">
              <span>
                OFFICIAL JIIT T&amp;P PORTAL · {activeOfficialBatch.label.toUpperCase()}
              </span>
              <a
                href={OFFICIAL_JIIT_PLACEMENT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Verified on jiit.ac.in <ExternalLink size={11} />
              </a>
            </div>
            <div className="jt-official-facts">
              <div>
                <strong>{activeOfficialBatch.companiesVisited}</strong>
                <span>Quality companies visited</span>
              </div>
              <div>
                <strong>₹{activeOfficialBatch.highestPackageLpa} L</strong>
                <span>{activeOfficialBatch.highestPackageDetail}</span>
              </div>
              {activeOfficialBatch.secondHighestLpa > 0 ? (
                <div>
                  <strong>₹{activeOfficialBatch.secondHighestLpa} L</strong>
                  <span>{activeOfficialBatch.secondHighestDetail}</span>
                </div>
              ) : null}
              {activeOfficialBatch.thirdHighestLpa > 0 ? (
                <div>
                  <strong>₹{activeOfficialBatch.thirdHighestLpa} L</strong>
                  <span>{activeOfficialBatch.thirdHighestDetail}</span>
                </div>
              ) : null}
              <div>
                <strong>
                  ₹{activeOfficialBatch.averagePackageLpa}L / ₹{activeOfficialBatch.medianPackageLpa}L
                </strong>
                <span>Official Avg / Median CTC</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Multi-Year Placement Rate & Package Trend Graph */}
      <div className="jt-place-panel">
        <div className="jt-place-panel-head">
          <div>
            <h3>
              <CalendarRange
                size={17}
                style={{ display: 'inline', verticalAlign: '-3px', marginRight: 7 }}
              />
              Every-Year Placement Trend &amp; Rate History
            </h3>
            <small>
              Combines official JIIT NIRF/T&amp;P reports with live DuckDNS batch feeds — auto-updates when new batches publish
            </small>
          </div>
          <div className="jt-place-seg" role="tablist" aria-label="Multi-year chart metric">
            <button
              type="button"
              role="tab"
              aria-selected={trendMetric === 'rate'}
              className={trendMetric === 'rate' ? 'active' : ''}
              onClick={() => setTrendMetric('rate')}
            >
              Placement Rate (%)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={trendMetric === 'packages'}
              className={trendMetric === 'packages' ? 'active' : ''}
              onClick={() => setTrendMetric('packages')}
            >
              Packages (LPA)
            </button>
          </div>
        </div>

        <div className="jt-trend-chart-box">
          {(() => {
            const count = Math.max(1, yearlyTrends.length);
            const svgWidth = 640;
            const slotW = (svgWidth - 40) / count;
            const chartBottom = 166;
            const chartMaxH = 122;

            const ratePoints = yearlyTrends
              .map((row, idx) => {
                if (row.placementPercentage === null) return null;
                const cx = 20 + idx * slotW + slotW / 2;
                const h = Math.max(8, Math.round((row.placementPercentage / 100) * chartMaxH));
                return `${cx},${chartBottom - h}`;
              })
              .filter(Boolean)
              .join(' ');

            return (
              <svg
                className="jt-trend-svg"
                viewBox={`0 0 ${svgWidth} 204`}
                role="img"
                aria-label={
                  trendMetric === 'rate'
                    ? 'Multi-year placement rate trend chart'
                    : 'Multi-year package comparison chart'
                }
              >
                {/* Horizontal reference gridlines */}
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const gy = chartBottom - Math.round(chartMaxH * ratio);
                  return (
                    <line
                      key={ratio}
                      x1="18"
                      y1={gy}
                      x2={svgWidth - 18}
                      y2={gy}
                      stroke="#e3e6ef"
                      strokeDasharray="3 4"
                    />
                  );
                })}

                {trendMetric === 'rate' && ratePoints ? (
                  <polyline
                    fill="none"
                    stroke="#e9b320"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={ratePoints}
                  />
                ) : null}

                {yearlyTrends.map((row, idx) => {
                  const centerX = 20 + idx * slotW + slotW / 2;
                  const isLive = row.status === 'LIVE_ONGOING' || row.status === 'OFFICIAL_LIVE';

                  if (trendMetric === 'rate') {
                    const pct = row.placementPercentage;
                    const barW = Math.min(44, slotW * 0.48);
                    const barH = pct !== null ? Math.max(10, Math.round((pct / 100) * chartMaxH)) : 14;
                    const barY = chartBottom - barH;
                    return (
                      <g key={row.academicYear}>
                        <rect
                          x={centerX - barW / 2}
                          y={barY}
                          width={barW}
                          height={barH}
                          rx={7}
                          fill={
                            pct === null
                              ? '#e9e3ff'
                              : isLive
                                ? '#e9b320'
                                : '#1f4482'
                          }
                          stroke={isLive ? '#1f4482' : 'none'}
                          strokeDasharray={isLive || pct === null ? '4 2' : undefined}
                        />
                        {pct !== null ? (
                          <circle cx={centerX} cy={barY} r={4} fill="#f4c84a" stroke="#1f4482" strokeWidth="1.5" />
                        ) : null}
                        <text
                          x={centerX}
                          y={barY - 8}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="800"
                          fill="currentColor"
                        >
                          {pct !== null ? `${pct}%` : 'NIRF n/a'}
                        </text>
                        <text
                          x={centerX}
                          y={186}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="currentColor"
                        >
                          {row.academicYear}
                        </text>
                        <text
                          x={centerX}
                          y={199}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="600"
                          fill={isLive ? '#a84605' : '#5b6483'}
                        >
                          {getStatusPillText(row.status)}
                        </text>
                      </g>
                    );
                  }

                  const groupW = Math.min(54, slotW * 0.64);
                  const singleW = Math.max(9, Math.floor((groupW - 6) / 3));
                  const highH = Math.max(8, Math.round((row.highestPackageLpa / maxTrendHighest) * chartMaxH));
                  const avgH =
                    row.averagePackageLpa !== null
                      ? Math.max(6, Math.round((row.averagePackageLpa / maxTrendHighest) * chartMaxH))
                      : 0;
                  const medH =
                    row.medianPackageLpa !== null
                      ? Math.max(6, Math.round((row.medianPackageLpa / maxTrendHighest) * chartMaxH))
                      : 0;
                  const startX = centerX - (singleW * 3 + 6) / 2;

                  return (
                    <g key={row.academicYear}>
                      <rect
                        x={startX}
                        y={chartBottom - highH}
                        width={singleW}
                        height={highH}
                        rx={4}
                        fill="#1f4482"
                      />
                      {avgH > 0 ? (
                        <rect
                          x={startX + singleW + 3}
                          y={chartBottom - avgH}
                          width={singleW}
                          height={avgH}
                          rx={4}
                          fill="#e9b320"
                        />
                      ) : null}
                      {medH > 0 ? (
                        <rect
                          x={startX + (singleW + 3) * 2}
                          y={chartBottom - medH}
                          width={singleW}
                          height={medH}
                          rx={4}
                          fill="#f4c84a"
                          stroke="#a84605"
                          strokeWidth="0.8"
                        />
                      ) : null}
                      <text
                        x={centerX}
                        y={chartBottom - highH - 6}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="800"
                        fill="currentColor"
                      >
                        ₹{row.highestPackageLpa}L
                      </text>
                      <text
                        x={centerX}
                        y={186}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="currentColor"
                      >
                        {row.academicYear}
                      </text>
                      <text
                        x={centerX}
                        y={199}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="600"
                        fill={isLive ? '#a84605' : '#5b6483'}
                      >
                        {getStatusPillText(row.status)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            );
          })()}

          {trendMetric === 'packages' ? (
            <div className="jt-trend-legend" aria-hidden="true">
              <span><i style={{ background: '#1f4482' }} /> Highest CTC</span>
              <span><i style={{ background: '#e9b320' }} /> Average CTC</span>
              <span><i style={{ background: '#f4c84a', border: '1px solid #a84605' }} /> Median CTC</span>
            </div>
          ) : null}
        </div>

        <div className="jt-trend-table-wrap">
          <table className="jt-trend-table">
            <thead>
              <tr>
                <th>Academic Year</th>
                <th>Status</th>
                <th>Placement Rate</th>
                <th>Highest Offer</th>
                <th>Avg / Median</th>
                <th>Top Offer &amp; Source</th>
              </tr>
            </thead>
            <tbody>
              {[...yearlyTrends].reverse().map((row) => {
                const canInspect = row.seasonId === '202627' || row.seasonId === '202526';
                const isSelected = row.seasonId === season;
                return (
                  <tr key={row.academicYear} className={isSelected ? 'selected' : ''}>
                    <td>
                      <strong>{row.academicYear}</strong>
                      <div className="jt-trend-sub">Batch {row.graduatingBatchYear}</div>
                    </td>
                    <td>
                      <span
                        className={`jt-trend-badge${
                          row.status === 'LIVE_ONGOING' || row.status === 'OFFICIAL_LIVE'
                            ? ' live'
                            : ''
                        }`}
                      >
                        {getStatusPillText(row.status)}
                      </span>
                    </td>
                    <td>
                      {row.placementPercentage !== null ? (
                        <>
                          <strong>{row.placementPercentage}%</strong>
                          {row.placedStudents && row.totalStudents ? (
                            <div className="jt-trend-sub">
                              {row.placedStudents}/{row.totalStudents} placed
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <span className="jt-trend-sub">Not published</span>
                      )}
                    </td>
                    <td>
                      <strong>₹{row.highestPackageLpa} LPA</strong>
                      {row.trackerHighestLpa &&
                      row.officialHighestLpa &&
                      row.officialHighestLpa !== row.trackerHighestLpa ? (
                        <div className="jt-trend-sub">
                          Tracker: ₹{row.trackerHighestLpa}L
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <span>
                        {row.averagePackageLpa ? `₹${row.averagePackageLpa}L avg` : '—'}
                      </span>
                      <div className="jt-trend-sub">
                        {row.medianPackageLpa ? `₹${row.medianPackageLpa}L median` : '—'}
                      </div>
                    </td>
                    <td>
                      <div className="jt-trend-source-cell">
                        <div>
                          <div>{row.topCompany}</div>
                          <div className="jt-trend-sub">{row.sourceLabel}</div>
                        </div>
                        {canInspect ? (
                          <button
                            type="button"
                            className="jt-place-btn"
                            onClick={() => {
                              setSeason(row.seasonId as PlacementSeason);
                              setSelectedBranch('ALL');
                            }}
                          >
                            {isSelected ? 'Viewing' : 'Inspect'}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Branch Chart & CTC Bands + Monthly Timeline */}
      <div className="jt-place-charts">
        <div className="jt-place-panel">
          <div className="jt-place-panel-head">
            <div>
              <h3>Branch-Wise Placement &amp; Packages</h3>
              <small>Click any branch bar to filter KPI stats above</small>
            </div>
            <span className="jt-pill">{dataset.branches.length} branches</span>
          </div>

          <div className="jt-branch-bars">
            {dataset.branches.map((row) => {
              const active = selectedBranch === row.branch;
              return (
                <button
                  key={row.branch}
                  type="button"
                  className={`jt-branch-row${active ? ' active' : ''}`}
                  onClick={() =>
                    setSelectedBranch((prev) => (prev === row.branch ? 'ALL' : row.branch))
                  }
                >
                  <div className="jt-branch-top">
                    <span>
                      {row.branch} ({row.placedStudents}/{row.totalStudents})
                    </span>
                    <span>{row.placementPercentage}%</span>
                  </div>
                  <div className="jt-branch-stats-line">
                    Avg {row.averagePackageLpa} LPA · Median {row.medianPackageLpa} LPA · Max{' '}
                    {row.highestPackageLpa} LPA · {row.totalOffers} offers
                  </div>
                  <div className="jt-branch-track" aria-hidden="true">
                    <div
                      className="jt-branch-fill"
                      style={{ width: `${Math.min(100, Math.max(4, row.placementPercentage))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="jt-place-panel">
          <div className="jt-place-panel-head">
            <div>
              <h3>Package Bands &amp; Hiring Wave</h3>
              <small>Disclosed CTC spread &amp; monthly offer cadence</small>
            </div>
            <span className="jt-pill">{dataset.overview.packagesDisclosed} disclosed</span>
          </div>

          <div className="jt-band-list">
            {dataset.packageBands.map((band) => (
              <div key={band.band} className="jt-band-row">
                <strong>{band.band}</strong>
                <div className="jt-band-track" aria-hidden="true">
                  <div
                    className="jt-band-fill"
                    style={{ width: `${Math.round((band.students / maxBandStudents) * 100)}%` }}
                  />
                </div>
                <span>{band.students}</span>
              </div>
            ))}
          </div>

          <div className="jt-timeline-wrap">
            <div className="jt-place-panel-head" style={{ marginBottom: 8 }}>
              <h3 style={{ fontSize: 15 }}>Monthly Offer Momentum</h3>
              <small>{dataset.timeline.length} periods</small>
            </div>
            <svg
              className="jt-timeline-svg"
              viewBox="0 0 420 150"
              role="img"
              aria-label="Monthly placement offer timeline bar chart"
            >
              {dataset.timeline.map((pt, idx) => {
                const slotWidth = 400 / Math.max(1, dataset.timeline.length);
                const barWidth = Math.min(34, slotWidth * 0.62);
                const barHeight = Math.max(10, Math.round((pt.offers / maxTimelineOffers) * 96));
                const x = 10 + idx * slotWidth + (slotWidth - barWidth) / 2;
                const y = 118 - barHeight;
                return (
                  <g key={pt.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={6}
                      fill={pt.offers === maxTimelineOffers ? '#1f4482' : '#e9b320'}
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="currentColor"
                    >
                      {pt.offers}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={138}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#57534e"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Top Offers & Top Recruiters */}
      <div className="jt-place-panel">
        <div className="jt-place-panel-head">
          <div>
            <h3>
              <Building2 size={17} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 7 }} />
              Top Offers &amp; Recruiters ({dataset.seasonLabel})
            </h3>
            <small>
              Aggregated company packages &amp; hire counts (student personal emails/enrolment IDs excluded)
            </small>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <input
              type="search"
              aria-label="Filter companies by name or role"
              placeholder="Filter company or role..."
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: '1px solid var(--border, #e6dccb)',
                background: 'var(--bg-cream, #faf6ee)',
                fontSize: 12.5,
              }}
            />
            <div className="jt-place-seg" role="tablist" aria-label="Recruiter ranking metric">
              <button
                type="button"
                role="tab"
                aria-selected={recruiterTab === 'package'}
                className={recruiterTab === 'package' ? 'active' : ''}
                onClick={() => setRecruiterTab('package')}
              >
                Highest Package
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={recruiterTab === 'hires'}
                className={recruiterTab === 'hires' ? 'active' : ''}
                onClick={() => setRecruiterTab('hires')}
              >
                Most Hires
              </button>
            </div>
          </div>
        </div>

        {recruiters.length === 0 ? (
          <p className="jt-lead" style={{ fontSize: 13 }}>
            No matching company found in this season.
          </p>
        ) : (
          <div className="jt-recruiters-grid">
            {recruiters.map((item) => (
              <div key={`${recruiterTab}-${item.company}`} className="jt-recruiter-card">
                <div>
                  <div className="jt-recruiter-name">{item.company}</div>
                  <div className="jt-recruiter-role">
                    {item.role} · Last offer {item.lastPlacedAt}
                  </div>
                </div>
                <div className="jt-recruiter-metric">
                  <strong>
                    {recruiterTab === 'package'
                      ? `${item.highestPackageLpa} LPA`
                      : `${item.placedStudents} placed`}
                  </strong>
                  <span>
                    {recruiterTab === 'package'
                      ? `${item.placedStudents} placed`
                      : item.highestPackageLpa > 0
                        ? `Up to ${item.highestPackageLpa} LPA`
                        : 'Package disclosed'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
