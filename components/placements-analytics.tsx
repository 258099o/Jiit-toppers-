'use client';

import { Building2, ExternalLink, RefreshCw, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  buildYearlyTrends,
  OFFICIAL_JIIT_PLACEMENT_URL,
  VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
  type PlacementsApiResponse,
} from '@/lib/placements-data';
import './placements-analytics.css';

const INITIAL: PlacementsApiResponse = {
  officialStatus: 'SNAPSHOT_FALLBACK',
  fetchedAt: '',
  officialUrl: OFFICIAL_JIIT_PLACEMENT_URL,
  officialBatches: VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
  yearlyTrends: buildYearlyTrends(),
};

const lpa = (value: number | null | undefined) => (value ? `₹${value.toFixed(2)} LPA` : '—');

export function PlacementsAnalytics() {
  const [payload, setPayload] = useState<PlacementsApiResponse>(INITIAL);
  const [batchYear, setBatchYear] = useState<number>(INITIAL.officialBatches[0]?.graduatingBatchYear ?? 0);
  const [refreshing, setRefreshing] = useState(false);

  async function fetchPayload(refresh: boolean) {
    try {
      const res = await fetch(`/api/placements${refresh ? '?refresh=1' : ''}`, { cache: 'no-store' });
      const json = res.ok ? ((await res.json()) as PlacementsApiResponse) : null;
      return json?.officialBatches?.length ? json : null;
    } catch {
      return null; // Keep the verified copy on screen.
    }
  }

  async function refresh() {
    setRefreshing(true);
    const next = await fetchPayload(true);
    if (next) setPayload(next);
    setRefreshing(false);
  }

  useEffect(() => {
    let active = true;
    void fetchPayload(false).then(next => { if (active && next) setPayload(next); });
    return () => { active = false; };
  }, []);

  const batch = payload.officialBatches.find(b => b.graduatingBatchYear === batchYear) ?? payload.officialBatches[0];
  const trends = payload.yearlyTrends;
  const maxHighest = Math.max(...trends.map(t => t.highestPackageLpa ?? 0), 1);

  return (
    <div className="place-shell">
      <div className="place-toolbar">
        <div role="radiogroup" aria-label="Graduating batch" className="place-batches">
          {payload.officialBatches.map(b => (
            <button key={b.graduatingBatchYear} type="button" role="radio" aria-checked={b.graduatingBatchYear === batch?.graduatingBatchYear}
              className="place-batch" onClick={() => setBatchYear(b.graduatingBatchYear)}>
              Batch {b.graduatingBatchYear}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw size={14} aria-hidden className={refreshing ? 'spin' : undefined} /> {refreshing ? 'Checking JIIT…' : 'Check for updates'}
        </button>
      </div>

      <p className="small muted place-source">
        {payload.officialStatus === 'LIVE'
          ? 'Read just now from JIIT’s Training & Placement page.'
          : 'Showing the last verified copy of JIIT’s Training & Placement page (the page could not be reached just now).'}{' '}
        <a href={OFFICIAL_JIIT_PLACEMENT_URL} target="_blank" rel="noreferrer">Open JIIT’s page <ExternalLink size={12} aria-hidden /></a>
      </p>

      {batch ? (
        <section className="place-batch-card" aria-labelledby="place-batch-title">
          <h3 id="place-batch-title">{batch.label}</h3>
          <dl className="place-facts">
            <div className="place-fact place-fact-lead"><dt>Highest package</dt><dd>{lpa(batch.highestPackageLpa)}</dd><span className="small muted">{batch.highestPackageDetail}</span></div>
            <div className="place-fact"><dt>2nd highest</dt><dd>{lpa(batch.secondHighestLpa)}</dd><span className="small muted">{batch.secondHighestDetail}</span></div>
            <div className="place-fact"><dt>3rd highest</dt><dd>{lpa(batch.thirdHighestLpa)}</dd><span className="small muted">{batch.thirdHighestDetail}</span></div>
            <div className="place-fact"><dt>Average package</dt><dd>{lpa(batch.averagePackageLpa)}</dd></div>
            <div className="place-fact"><dt>Median package</dt><dd>{lpa(batch.medianPackageLpa)}</dd></div>
            <div className="place-fact"><dt>Companies visited</dt><dd>{batch.companiesVisited || '—'}</dd></div>
          </dl>
          {batch.offerTiers.length > 0 && (
            <div className="table-wrap">
              <table className="place-tiers">
                <caption className="small muted">Offers by package range</caption>
                <thead><tr><th scope="col">Package range</th><th scope="col">Companies</th><th scope="col">Offers</th></tr></thead>
                <tbody>{batch.offerTiers.map(t => <tr key={t.label}><td>{t.label}</td><td>{t.companies}</td><td>{t.offers}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <section className="place-trend" aria-labelledby="place-trend-title">
        <h3 id="place-trend-title"><TrendingUp size={17} aria-hidden /> Year by year</h3>
        <ol className="place-years">
          {trends.map(t => (
            <li key={t.academicYear} className="place-year">
              <div className="place-year-head">
                <strong>Batch {t.graduatingBatchYear}</strong>
                <span className="small muted">{t.sourceLabel}</span>
              </div>
              <div className="place-bar" aria-hidden><span style={{ width: `${((t.highestPackageLpa ?? 0) / maxHighest) * 100}%` }} /></div>
              <p className="small place-year-line">
                Highest {lpa(t.highestPackageLpa)}
                {t.medianPackageLpa ? `, median ${lpa(t.medianPackageLpa)}` : ''}
                {t.placementPercentage ? `, ${t.placementPercentage}% placed (${t.placedStudents} of ${t.totalStudents})` : ''}
                {t.companiesVisited ? <>, <Building2 size={12} aria-hidden /> {t.companiesVisited} companies</> : null}
              </p>
            </li>
          ))}
        </ol>
        <p className="small muted">Placement rates come from JIIT’s NIRF submissions for UG B.Tech; packages from JIIT’s Training & Placement announcements.</p>
      </section>
    </div>
  );
}
