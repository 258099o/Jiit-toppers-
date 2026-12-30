'use client';

import { rateLimitText } from '@/lib/client/api-errors.mjs';
import Link from 'next/link';
import {
  Award,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  Calculator,
  ExternalLink,
  Layers,
  PieChart,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  buildYearlyTrends,
  OFFICIAL_JIIT_PLACEMENT_URL,
  VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
  type OfficialBatchHighlight,
  type PlacementsApiResponse,
  type YearlyPlacementTrend,
} from '@/lib/placements-data';
import './placements-analytics.css';

const INITIAL: PlacementsApiResponse = {
  officialStatus: 'SNAPSHOT_FALLBACK',
  fetchedAt: '',
  officialUrl: OFFICIAL_JIIT_PLACEMENT_URL,
  officialBatches: VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
  yearlyTrends: buildYearlyTrends(),
};

let clientCache: { payload: PlacementsApiResponse; at: number } | null = null;
const CLIENT_CACHE_MS = 120_000;

type SliceItem = {
  id: string;
  label: string;
  offers: number;
  companies: number;
  color: string;
  hint: string;
};

type TrendMetric = 'highest' | 'median' | 'rate';
type PieMetric = 'offers' | 'companies';

const SLICE_COLORS = ['#b83227', '#c88d19', '#237a43', '#1d5bb8', '#6b4fc4'] as const;

const lpa = (value: number | null | undefined) => (value ? `₹${value.toFixed(2)} LPA` : '—');

function parseCompanyAndOffers(detail: string, fallbackCompany: string) {
  const clean = detail.trim();
  const companyMatch = clean.match(/by\s+([^(]+?)(?:\s*\(|$)/i);
  const offersMatch = clean.match(/\((\d+)\s*offers?\)/i);
  return {
    company: companyMatch ? companyMatch[1].trim() : fallbackCompany,
    offers: offersMatch ? Number(offersMatch[1]) : 1,
  };
}

function buildTierSlices(batch: OfficialBatchHighlight): SliceItem[] {
  const podiumEntries = [
    parseCompanyAndOffers(batch.highestPackageDetail, 'Top Recruiter'),
    parseCompanyAndOffers(batch.secondHighestDetail, '2nd Recruiter'),
    parseCompanyAndOffers(batch.thirdHighestDetail, '3rd Recruiter'),
  ].filter(Boolean);

  const podiumOffers = podiumEntries.reduce((sum, item) => sum + item.offers, 0);
  const slices: SliceItem[] = [];

  if (podiumOffers > 0) {
    slices.push({
      id: 'podium',
      label: `Top 3 Recruiters (≥ ₹${batch.thirdHighestLpa.toFixed(0)}L)`,
      offers: podiumOffers,
      companies: podiumEntries.length,
      color: SLICE_COLORS[0],
      hint: podiumEntries.map(p => `${p.company} (${p.offers})`).join(' · '),
    });
  }

  batch.offerTiers.forEach((tier, idx) => {
    slices.push({
      id: `tier-${idx}`,
      label: tier.label.replace(/Rs\.\s*/gi, '₹').replace(/\s*Lacs?/gi, 'L'),
      offers: tier.offers,
      companies: tier.companies,
      color: SLICE_COLORS[(idx + 1) % SLICE_COLORS.length],
      hint: `${tier.companies} companies · ${tier.offers} offers`,
    });
  });

  return slices;
}

function DonutChart({
  slices,
  metric,
  activeId,
  onSelect,
}: {
  slices: SliceItem[];
  metric: PieMetric;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(
    1,
    slices.reduce((sum, s) => sum + (metric === 'offers' ? s.offers : s.companies), 0),
  );

  const segments = slices.reduce<Array<SliceItem & { value: number; pct: number; length: number; offset: number }>>(
    (acc, slice) => {
      const value = metric === 'offers' ? slice.offers : slice.companies;
      const pct = Math.round((value / total) * 1000) / 10;
      const length = (value / total) * circumference;
      const usedLength = acc.reduce((sum, prev) => sum + prev.length, 0);
      acc.push({ ...slice, value, pct, length, offset: -usedLength });
      return acc;
    },
    [],
  );

  const highlighted = segments.find(s => s.id === activeId) ?? segments[0];

  return (
    <div className="place-donut-wrap">
      <div className="place-donut-svg-box">
        <svg viewBox="0 0 180 180" className="place-donut-svg" role="img" aria-label={`Placement ${metric} pie chart`}>
          <circle cx="90" cy="90" r={radius} fill="none" stroke="var(--border)" strokeWidth="22" opacity="0.45" />
          <g transform="rotate(-90 90 90)">
            {segments.map(seg => {
              const isSelected = highlighted?.id === seg.id;
              return (
                <circle
                  key={seg.id}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isSelected ? 26 : 21}
                  strokeDasharray={`${Math.max(2, seg.length - 2)} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  className="place-donut-slice"
                  onMouseEnter={() => onSelect(seg.id)}
                  onClick={() => onSelect(seg.id)}
                />
              );
            })}
          </g>
        </svg>
        {highlighted && (
          <div className="place-donut-center">
            <strong className="place-donut-num">{highlighted.pct}%</strong>
            <span className="place-donut-val">
              {highlighted.value.toLocaleString('en-IN')} {metric}
            </span>
          </div>
        )}
      </div>

      <ul className="place-donut-legend">
        {segments.map(seg => {
          const active = highlighted?.id === seg.id;
          return (
            <li key={seg.id}>
              <button
                type="button"
                className={`place-legend-btn${active ? ' is-active' : ''}`}
                onMouseEnter={() => onSelect(seg.id)}
                onClick={() => onSelect(seg.id)}
              >
                <span className="place-legend-swatch" style={{ background: seg.color }} aria-hidden="true" />
                <span className="place-legend-text">
                  <strong>{seg.label}</strong>
                  <small className="muted">{seg.hint}</small>
                </span>
                <span className="place-legend-pct">{seg.pct}%</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function YearlyTrendExplorer({
  trends,
  metric,
  onMetricChange,
}: {
  trends: YearlyPlacementTrend[];
  metric: TrendMetric;
  onMetricChange: (m: TrendMetric) => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number>(
    trends[trends.length - 1]?.graduatingBatchYear ?? 2027,
  );

  const valueOf = (t: YearlyPlacementTrend) => {
    if (metric === 'highest') return t.highestPackageLpa ?? 0;
    if (metric === 'median') return t.medianPackageLpa ?? 0;
    return t.placementPercentage ?? 0;
  };

  const maxVal = Math.max(...trends.map(valueOf), 1);
  const selected = trends.find(t => t.graduatingBatchYear === selectedYear) ?? trends[trends.length - 1];
  const nirfRows = trends.filter(t => typeof t.placementPercentage === 'number');
  const latestNirf = nirfRows[nirfRows.length - 1];

  return (
    <div className="place-trend-panel stack">
      <div className="place-chart-head">
        <div>
          <h3 className="h4" style={{ margin: 0 }}>
            <TrendingUp size={17} aria-hidden="true" /> Multi-Year Trajectory (2022–2027)
          </h3>
          <p className="tiny muted" style={{ margin: '2px 0 0' }}>
            Click or hover any batch bar to inspect exact verified figures
          </p>
        </div>
        <div className="seg" role="group" aria-label="Trend metric">
          <button type="button" className="seg-item" aria-pressed={metric === 'highest'} onClick={() => onMetricChange('highest')}>
            Highest CTC
          </button>
          <button type="button" className="seg-item" aria-pressed={metric === 'median'} onClick={() => onMetricChange('median')}>
            Median CTC
          </button>
          <button type="button" className="seg-item" aria-pressed={metric === 'rate'} onClick={() => onMetricChange('rate')}>
            Placed %
          </button>
        </div>
      </div>

      <div className="place-vbars" role="group" aria-label="Yearly comparison chart">
        {trends.map(t => {
          const val = valueOf(t);
          const heightPct = val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 0;
          const active = selected?.graduatingBatchYear === t.graduatingBatchYear;
          return (
            <button
              key={t.academicYear}
              type="button"
              className={`place-vbar-col${active ? ' is-active' : ''}`}
              onMouseEnter={() => setSelectedYear(t.graduatingBatchYear)}
              onClick={() => setSelectedYear(t.graduatingBatchYear)}
            >
              <span className="place-vbar-val">
                {val > 0 ? (metric === 'rate' ? `${val.toFixed(1)}%` : `₹${val.toFixed(1)}L`) : 'N/A'}
              </span>
              <span className="place-vbar-track">
                <span
                  className={`place-vbar-fill${val === 0 ? ' is-empty' : ''}`}
                  style={{ height: `${heightPct || 8}%` }}
                />
              </span>
              <span className="place-vbar-yr">{t.graduatingBatchYear}</span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="place-selected-year">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <strong>Batch {selected.graduatingBatchYear} ({selected.academicYear})</strong>
            <span className="badge badge-warm">{selected.sourceLabel}</span>
          </div>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Peak: <strong>{lpa(selected.highestPackageLpa)}</strong>
            {selected.medianPackageLpa ? <> · Median: <strong>{lpa(selected.medianPackageLpa)}</strong></> : null}
            {selected.averagePackageLpa ? <> · Avg: <strong>{lpa(selected.averagePackageLpa)}</strong></> : null}
            {selected.placementPercentage ? <> · Placed: <strong>{selected.placementPercentage}% ({selected.placedStudents}/{selected.totalStudents})</strong></> : null}
            {selected.companiesVisited ? <> · <strong>{selected.companiesVisited}</strong> companies</> : null}
          </p>
        </div>
      )}

      {latestNirf && (
        <div className="place-nirf-strip">
          <span className="tiny muted">NIRF UG Placement Rate:</span>
          <div className="place-nirf-pills">
            {nirfRows.map(r => (
              <button
                key={r.academicYear}
                type="button"
                className={`chip${selectedYear === r.graduatingBatchYear ? ' is-active' : ''}`}
                onClick={() => {
                  setSelectedYear(r.graduatingBatchYear);
                  onMetricChange('rate');
                }}
              >
                {r.graduatingBatchYear}: <strong>{r.placementPercentage}%</strong>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PlacementsAnalytics() {
  const [payload, setPayload] = useState<PlacementsApiResponse>(() =>
    clientCache && Date.now() - clientCache.at < CLIENT_CACHE_MS ? clientCache.payload : INITIAL,
  );
  const [batchYear, setBatchYear] = useState<number>(INITIAL.officialBatches[0]?.graduatingBatchYear ?? 2027);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState('');
  const [pieMetric, setPieMetric] = useState<PieMetric>('offers');
  const [activeSlice, setActiveSlice] = useState<string | null>('podium');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('highest');
  const [showTable, setShowTable] = useState(false);
  const [estimatorCtc, setEstimatorCtc] = useState<number>(10.62);

  async function fetchPayload(refresh: boolean, onLimit?: (message: string) => void) {
    try {
      const res = await fetch(`/api/placements${refresh ? '?refresh=1' : ''}`, { cache: 'no-store' });
      if (onLimit && res.status === 429) onLimit(rateLimitText(await res.json().catch(() => null)) ?? '');
      const json = res.ok ? ((await res.json()) as PlacementsApiResponse) : null;
      if (json?.officialBatches?.length) {
        clientCache = { payload: json, at: Date.now() };
        return json;
      }
      return null;
    } catch {
      return null;
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshNote('');
    const next = await fetchPayload(true, setRefreshNote);
    if (next) setPayload(next);
    setRefreshing(false);
  }

  useEffect(() => {
    if (clientCache && Date.now() - clientCache.at < CLIENT_CACHE_MS) return;
    let active = true;
    void fetchPayload(false).then(next => {
      if (active && next) setPayload(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const batch = payload.officialBatches.find(b => b.graduatingBatchYear === batchYear) ?? payload.officialBatches[0];
  const prevBatch = payload.officialBatches.find(b => b.graduatingBatchYear === (batch?.graduatingBatchYear ?? 0) - 1);
  const trends = payload.yearlyTrends;

  const slices = useMemo(() => (batch ? buildTierSlices(batch) : []), [batch]);
  const totalTierOffers = useMemo(
    () => (batch ? batch.offerTiers.reduce((sum, t) => sum + t.offers, 0) : 0),
    [batch],
  );
  const totalTierCompanies = useMemo(
    () => (batch ? batch.offerTiers.reduce((sum, t) => sum + t.companies, 0) : 0),
    [batch],
  );

  const podium = useMemo(() => {
    if (!batch) return [];
    const maxVal = Math.max(batch.highestPackageLpa || 1, 1);
    return [
      {
        rank: '#1 Highest',
        lpa: batch.highestPackageLpa,
        ...parseCompanyAndOffers(batch.highestPackageDetail, 'Top Offer'),
        pct: Math.round((batch.highestPackageLpa / maxVal) * 100),
      },
      {
        rank: '#2 Runner-up',
        lpa: batch.secondHighestLpa,
        ...parseCompanyAndOffers(batch.secondHighestDetail, '2nd Offer'),
        pct: Math.round((batch.secondHighestLpa / maxVal) * 100),
      },
      {
        rank: '#3 Third',
        lpa: batch.thirdHighestLpa,
        ...parseCompanyAndOffers(batch.thirdHighestDetail, '3rd Offer'),
        pct: Math.round((batch.thirdHighestLpa / maxVal) * 100),
      },
    ].filter(item => item.lpa > 0);
  }, [batch]);

  const medianDelta =
    batch && prevBatch && batch.medianPackageLpa && prevBatch.medianPackageLpa
      ? batch.medianPackageLpa - prevBatch.medianPackageLpa
      : null;

  // Illustrative CTC -> in-hand monthly estimate (~74% fixed base at moderate CTCs, tapering slightly for equity-heavy high CTCs).
  const estimatedBaseRatio = estimatorCtc > 30 ? 0.56 : estimatorCtc > 16 ? 0.68 : 0.78;
  const approxMonthlyInHand = Math.round(((estimatorCtc * 100000 * estimatedBaseRatio) / 12) / 1000) * 1000;

  return (
    <div className="place-shell">
      {/* Toolbar */}
      <div className="place-toolbar">
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <label className="place-batch-wrap">
            <span className="sr-only">Graduating batch</span>
            <select
              className="select place-batch-select"
              value={batch?.graduatingBatchYear ?? ''}
              onChange={e => {
                const nextYear = Number(e.target.value);
                setBatchYear(nextYear);
                const nextBatch = payload.officialBatches.find(b => b.graduatingBatchYear === nextYear);
                if (nextBatch?.averagePackageLpa) setEstimatorCtc(nextBatch.averagePackageLpa);
              }}
            >
              {payload.officialBatches.map(b => (
                <option key={b.graduatingBatchYear} value={b.graduatingBatchYear}>
                  Batch {b.graduatingBatchYear}
                </option>
              ))}
            </select>
          </label>

          <span className={`place-status-pill${payload.officialStatus === 'LIVE' ? ' is-live' : ''}`}>
            <span className="place-status-dot" aria-hidden="true" />
            {payload.officialStatus === 'LIVE' ? 'Live · JIIT T&P' : 'Verified Official Snapshot'}
          </span>
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={() => void handleRefresh()} disabled={refreshing}>
            <RefreshCw size={14} aria-hidden="true" className={refreshing ? 'spin' : undefined} />
            {refreshing ? 'Checking JIIT…' : 'Sync Live Data'}
          </button>
          <a href={OFFICIAL_JIIT_PLACEMENT_URL} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary">
            Official JIIT T&amp;P <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
        {refreshNote && <p className="small" role="status">{refreshNote}</p>}
      </div>

      {/* 4 KPI Telemetry Cards */}
      {batch && (
        <div className="place-kpis">
          <div className="place-kpi place-kpi-gold">
            <span className="place-kpi-label">Highest Package ({batch.graduatingBatchYear})</span>
            <strong className="place-kpi-val">{lpa(batch.highestPackageLpa)}</strong>
            <span className="tiny muted">{batch.highestPackageDetail}</span>
          </div>

          <div className="place-kpi place-kpi-blue">
            <span className="place-kpi-label">Average / Median CTC</span>
            <strong className="place-kpi-val">
              {lpa(batch.averagePackageLpa)} <span className="place-kpi-sep">/</span> {lpa(batch.medianPackageLpa)}
            </strong>
            <span className="tiny muted">
              {medianDelta !== null
                ? `Median ${medianDelta >= 0 ? `+₹${medianDelta.toFixed(2)}` : `-₹${Math.abs(medianDelta).toFixed(2)}`} LPA vs ${prevBatch?.graduatingBatchYear}`
                : `Graduating Batch ${batch.graduatingBatchYear}`}
            </span>
          </div>

          <div className="place-kpi place-kpi-crimson">
            <span className="place-kpi-label">Companies Visited</span>
            <strong className="place-kpi-val">{batch.companiesVisited || '—'}</strong>
            <span className="tiny muted">
              {totalTierCompanies > 0 ? `${totalTierCompanies} tier recruiters itemized` : 'Institutional drive tally'}
            </span>
          </div>

          <div className="place-kpi place-kpi-green">
            <span className="place-kpi-label">Total Tiered Offers</span>
            <strong className="place-kpi-val">{totalTierOffers.toLocaleString('en-IN')}</strong>
            <span className="tiny muted">
              {batch.offerTiers[0] && totalTierOffers > 0
                ? `${Math.round((batch.offerTiers[0].offers / totalTierOffers) * 100)}% in top CTC bracket`
                : 'Published tier breakdown'}
            </span>
          </div>
        </div>
      )}

      {/* Visual Charts Row: Donut / Pie Chart + Multi-Year Trajectory */}
      {batch && (
        <div className="place-charts-grid">
          <section className="place-chart-card stack" aria-labelledby="place-pie-title">
            <div className="place-chart-head">
              <div>
                <h2 id="place-pie-title" className="h4" style={{ margin: 0 }}>
                  <PieChart size={17} aria-hidden="true" /> Package Tier Breakdown ({batch.graduatingBatchYear})
                </h2>
                <p className="tiny muted" style={{ margin: '2px 0 0' }}>
                  Click or hover any ring segment to inspect share &amp; recruiters
                </p>
              </div>
              <div className="seg" role="group" aria-label="Pie metric">
                <button type="button" className="seg-item" aria-pressed={pieMetric === 'offers'} onClick={() => setPieMetric('offers')}>
                  Offers
                </button>
                <button type="button" className="seg-item" aria-pressed={pieMetric === 'companies'} onClick={() => setPieMetric('companies')}>
                  Companies
                </button>
              </div>
            </div>

            <DonutChart
              slices={slices}
              metric={pieMetric}
              activeId={activeSlice}
              onSelect={setActiveSlice}
            />
          </section>

          <section className="place-chart-card" aria-label="Multi-year placement trends">
            <YearlyTrendExplorer
              trends={trends}
              metric={trendMetric}
              onMetricChange={setTrendMetric}
            />
          </section>
        </div>
      )}

      {/* Bottom Interactive Row: Top Recruiters Podium + Interactive Package Estimator */}
      {batch && (
        <div className="place-charts-grid">
          <section className="place-chart-card stack" aria-labelledby="place-podium-title">
            <div className="place-chart-head">
              <h3 id="place-podium-title" className="h4" style={{ margin: 0 }}>
                <Award size={17} aria-hidden="true" /> Top Offers Podium ({batch.graduatingBatchYear})
              </h3>
              <span className="badge badge-accent">{batch.academicYear} Cycle</span>
            </div>

            <ul className="place-podium-list">
              {podium.map(item => (
                <li key={item.rank} className="place-podium-item">
                  <div className="place-podium-row">
                    <div className="row" style={{ gap: 8 }}>
                      <span className="badge badge-warm">{item.rank}</span>
                      <strong>{item.company}</strong>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="tiny muted">{item.offers} {item.offers === 1 ? 'offer' : 'offers'}</span>
                      <strong className="place-podium-lpa">{lpa(item.lpa)}</strong>
                    </div>
                  </div>
                  <div className="place-bar" aria-hidden="true">
                    <span style={{ width: `${item.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="place-chart-card stack" aria-labelledby="place-estimator-title">
            <div className="place-chart-head">
              <div>
                <h3 id="place-estimator-title" className="h4" style={{ margin: 0 }}>
                  <Calculator size={17} aria-hidden="true" /> CTC In-Hand Planner
                </h3>
                <p className="tiny muted" style={{ margin: '2px 0 0' }}>
                  Explore approximate monthly fixed pay across JIIT offer packages
                </p>
              </div>
              <Link href="/careers" className="btn btn-sm">
                <BriefcaseBusiness size={14} aria-hidden="true" /> Track Applications
              </Link>
            </div>

            <div className="place-estimator-box">
              <div className="place-estimator-top">
                <label htmlFor="ctc-range" className="small">
                  Selected CTC: <strong>₹{estimatorCtc.toFixed(2)} LPA</strong>
                </label>
                <span className="place-inhand-val">~₹{approxMonthlyInHand.toLocaleString('en-IN')}/mo</span>
              </div>
              <input
                id="ctc-range"
                type="range"
                min={4}
                max={65}
                step={0.5}
                value={Math.min(65, Math.max(4, estimatorCtc))}
                onChange={e => setEstimatorCtc(Number(e.target.value))}
                className="place-slider"
              />
              <div className="chip-group">
                {batch.medianPackageLpa > 0 && (
                  <button type="button" className="chip" onClick={() => setEstimatorCtc(batch.medianPackageLpa)}>
                    Median (₹{batch.medianPackageLpa}L)
                  </button>
                )}
                {batch.averagePackageLpa > 0 && (
                  <button type="button" className="chip" onClick={() => setEstimatorCtc(batch.averagePackageLpa)}>
                    Average (₹{batch.averagePackageLpa}L)
                  </button>
                )}
                {batch.thirdHighestLpa > 0 && (
                  <button type="button" className="chip" onClick={() => setEstimatorCtc(batch.thirdHighestLpa)}>
                    Top Tier (₹{batch.thirdHighestLpa}L)
                  </button>
                )}
              </div>
              <p className="tiny muted" style={{ margin: 0 }}>
                Illustrative planning guide assuming ~{Math.round(estimatedBaseRatio * 100)}% cash base before tax/PF; actual offers vary in equity vesting and bonuses.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* Expandable Exact Data Matrix */}
      <section className="place-chart-card stack" aria-label="Full placement record table">
        <div className="place-chart-head">
          <div className="row" style={{ gap: 8 }}>
            <Layers size={17} aria-hidden="true" />
            <h3 className="h4" style={{ margin: 0 }}>Complete Multi-Year Summary Table</h3>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setShowTable(v => !v)}>
            <BarChart3 size={14} aria-hidden="true" />
            {showTable ? 'Hide table' : 'Show full table'}
          </button>
        </div>

        {showTable && (
          <div className="table-wrap">
            <table className="place-tiers">
              <thead>
                <tr>
                  <th scope="col">Batch</th>
                  <th scope="col">Highest CTC</th>
                  <th scope="col">Average CTC</th>
                  <th scope="col">Median CTC</th>
                  <th scope="col">Placement %</th>
                  <th scope="col">Companies</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {[...trends].reverse().map(t => (
                  <tr key={t.academicYear}>
                    <td><strong>{t.graduatingBatchYear}</strong></td>
                    <td>{lpa(t.highestPackageLpa)}</td>
                    <td>{lpa(t.averagePackageLpa)}</td>
                    <td>{lpa(t.medianPackageLpa)}</td>
                    <td>{t.placementPercentage ? `${t.placementPercentage}% (${t.placedStudents}/${t.totalStudents})` : '—'}</td>
                    <td>{t.companiesVisited ? <><Building2 size={12} aria-hidden="true" /> {t.companiesVisited}</> : '—'}</td>
                    <td className="small muted">{t.sourceLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="tiny muted" style={{ margin: 0 }}>
          Placement rates come from official JIIT NIRF UG submissions; package highlights &amp; offer tiers are read from JIIT&apos;s Training &amp; Placement portal.
        </p>
      </section>
    </div>
  );
}
