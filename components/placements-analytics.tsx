'use client';

import {
  Award,
  BarChart3,
  Building2,
  ExternalLink,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  VERIFIED_PLACEMENT_SNAPSHOTS,
  type PlacementSeason,
  type PlacementsApiResponse,
} from '@/lib/placements-data';
import './placements-analytics.css';

export function PlacementsAnalytics({ externalQuery = '' }: { externalQuery?: string }) {
  const [season, setSeason] = useState<PlacementSeason>('202627');
  const [payload, setPayload] = useState<PlacementsApiResponse>(() => ({
    season: '202627',
    sourceStatus: 'SNAPSHOT_FALLBACK',
    fetchedAt: VERIFIED_PLACEMENT_SNAPSHOTS['202627'].generatedAt,
    data: VERIFIED_PLACEMENT_SNAPSHOTS['202627'],
  }));
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [recruiterTab, setRecruiterTab] = useState<'package' | 'hires'>('package');
  const [companyFilter, setCompanyFilter] = useState('');
  const [refreshing, setRefreshing] = useState(false);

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
    return () => {
      active = false;
    };
  }, [season]);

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
  const displayHighest = activeBranchStat
    ? activeBranchStat.highestPackageLpa
    : dataset.overview.highestPackageLpa;
  const displayOffers = activeBranchStat
    ? activeBranchStat.totalOffers
    : dataset.overview.totalOffers;

  const maxBandStudents = Math.max(1, ...dataset.packageBands.map((b) => b.students));
  const maxTimelineOffers = Math.max(1, ...dataset.timeline.map((t) => t.offers));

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
            {payload.sourceStatus === 'LIVE'
              ? 'Live API Connected'
              : 'Verified Baseline Snapshot'}
          </span>
        </div>

        <div className="jt-place-meta">
          <button
            type="button"
            className="jt-place-btn"
            disabled={refreshing}
            onClick={() => void handleManualRefresh()}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Syncing...' : 'Refresh Live'}
          </button>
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
            <span className="jt-kicker" style={{ color: '#fcd34d' }}>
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
            <strong className="jt-place-kpi-val">{displayHighest} LPA</strong>
            <span className="jt-place-kpi-note">
              {selectedBranch === 'ALL'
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
                      fill={pt.offers === maxTimelineOffers ? '#111111' : '#ca8a04'}
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#111111"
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
