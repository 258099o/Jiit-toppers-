import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, BookOpenCheck, Calculator, ClipboardList, FileSpreadsheet, LineChart as LineIcon, Target } from 'lucide-react';
import { AcademicCalculators } from '@/components/academic-calculators';
import { AcademicRecordsManager } from '@/components/lazy-panels';
import { ForecastPanel } from '@/components/academics/forecast-panel';
import { CgpaPredictor } from '@/components/academics/cgpa-predictor';
import { OfficialJiitLinks } from '@/components/official-jiit-links';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { BarChart, LineChart } from '@/components/ui/charts';
import { EmptyState, PageHeader, ProgressRing, Stat } from '@/components/ui/display';
import { UrlTabs } from '@/components/ui/url-tabs';
import type { AcademicSummary } from '@/lib/academic-summary.mjs';
import { getViewer } from '@/lib/auth/viewer';
import { loadAcademicSummary } from '@/lib/server/academics';

export const metadata: Metadata = {
  title: 'Academics',
  description: 'Track grades and attendance, see SGPA and CGPA trends, and forecast the SGPA you need.',
};
export const dynamic = 'force-dynamic';

const TABS = ['overview', 'records', 'calculators', 'forecast'] as const;
type Tab = (typeof TABS)[number];

export default async function AcademicsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initial: Tab = (TABS as readonly string[]).includes(tab ?? '') ? (tab as Tab) : 'overview';
  const viewer = await getViewer();
  const summary = viewer.user ? await loadAcademicSummary(viewer.user.id) : null;
  const gate = <ViewerGate viewer={viewer} next="/academics" feature="academic records" />;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        title="Academics"
        lead="Your grades, SGPA and CGPA calculators, and attendance planning."
        actions={<Link href="/academics?tab=records" className="btn btn-brand"><ClipboardList size={16} aria-hidden="true" /> Manage records</Link>}
      />

      <UrlTabs<Tab>
        idPrefix="academics"
        label="Academics sections"
        initial={initial}
        options={[
          { value: 'overview', label: 'Overview', icon: <LineIcon size={15} /> },
          { value: 'records', label: 'Records', icon: <FileSpreadsheet size={15} /> },
          { value: 'calculators', label: 'Calculators', icon: <Calculator size={15} /> },
          { value: 'forecast', label: 'CGPA predictor', icon: <Target size={15} /> },
        ]}
        panels={{
          overview: viewer.user ? (summary ? <Overview summary={summary} /> : <DatabaseDown />) : gate,
          records: viewer.user ? <div className="legacy-ui"><AcademicRecordsManager /></div> : gate,
          calculators: <div className="legacy-ui"><AcademicCalculators /></div>,
          forecast: (
            <div className="stack">
              <CgpaPredictor fromRecords={(summary?.terms ?? []).flatMap(term => (term.sgpa !== null && term.semesterNumber ? [{ semester: term.semesterNumber, sgpa: term.sgpa, credits: term.gradedCredits }] : []))} />
              <details className="card">
                <summary className="strong">Only next semester: required SGPA</summary>
                <div style={{ marginTop: 12 }}><ForecastPanel initialCgpa={summary?.cgpa ?? null} initialCredits={summary?.gradedCredits ?? 0} /></div>
              </details>
              {!viewer.user && <p className="small muted">Sign in and add your results to pre-fill your current CGPA automatically.</p>}
            </div>
          ),
        }}
      />

      <OfficialJiitLinks section="academics" title="Official academic sources" />
    </div>
  );
}

function DatabaseDown() {
  return (
    <div className="notice notice-warning" role="status">
      <AlertTriangle size={18} aria-hidden="true" />
      <div><strong>Academic records are temporarily unavailable.</strong><p className="small">The database could not be reached. Calculators and the forecast still work.</p></div>
    </div>
  );
}

function Overview({ summary }: { summary: AcademicSummary }) {
  if (summary.terms.length === 0) {
    return (
      <EmptyState icon={BookOpenCheck} title="No academic records yet" description="Add a semester and its subjects, or import a CSV you exported yourself. Your SGPA, CGPA and attendance trends will appear here.">
        <Link href="/academics?tab=records" className="btn btn-brand">Add your first semester</Link>
      </EmptyState>
    );
  }

  const latest = summary.latestTerm;
  const trend = summary.terms.map(term => ({ label: `S${term.semesterNumber}`, value: term.sgpa }));
  const cgpaTrend = summary.terms.map(term => ({ label: `S${term.semesterNumber}`, value: term.cgpaAfter }));
  const attendanceBars = (latest?.subjects ?? [])
    .filter(subject => subject.attendancePercent !== null)
    .map(subject => ({ label: subject.code, value: subject.attendancePercent as number }));

  return (
    <div className="stack stack-lg">
      <div className="grid grid-4">
        <div className="card"><Stat label="CGPA (estimate)" value={summary.cgpa?.toFixed(2) ?? '—'} hint={`${summary.gradedCredits} graded credits`} /></div>
        <div className="card"><Stat label={`Latest SGPA · ${latest?.label ?? ''}`} value={latest?.sgpa?.toFixed(2) ?? '—'} hint={latest && !latest.complete ? 'Some grades missing' : 'All subjects graded'} /></div>
        <div className="card"><Stat label="Semesters tracked" value={summary.terms.length} hint={`${latest?.subjects.length ?? 0} subjects this term`} /></div>
        <div className="card row" style={{ flexWrap: 'nowrap' }}>
          <ProgressRing value={latest?.attendancePercent ?? 0} size={72} stroke={8} label="Overall attendance">
            <strong>{latest?.attendancePercent !== null && latest?.attendancePercent !== undefined ? `${Math.round(latest.attendancePercent)}%` : '—'}</strong>
          </ProgressRing>
          <Stat label="Attendance" value={summary.atRisk.length ? `${summary.atRisk.length} at risk` : 'On track'} hint="Latest term" />
        </div>
      </div>

      {summary.atRisk.length > 0 && (
        <div className="notice notice-warning" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Below target in {summary.atRisk.map(subject => subject.code).join(', ')}</strong>
            <p className="small">Use the attendance planner to see how many classes you need. <Link href="/academics?tab=calculators">Open calculators</Link></p>
          </div>
        </div>
      )}

      <div className="grid grid-2">
        <section className="card stack" aria-labelledby="sgpa-trend">
          <div className="card-head"><div><h2 id="sgpa-trend">SGPA by semester</h2><p>Credit-weighted from your saved grades.</p></div></div>
          <LineChart data={trend} label="SGPA by semester" />
        </section>
        <section className="card stack" aria-labelledby="cgpa-trend">
          <div className="card-head"><div><h2 id="cgpa-trend">Cumulative CGPA</h2><p>How your CGPA moved after each semester.</p></div></div>
          <LineChart data={cgpaTrend} label="Cumulative CGPA after each semester" />
        </section>
      </div>

      <section className="card stack" aria-labelledby="attendance-chart">
        <div className="card-head"><div><h2 id="attendance-chart">Attendance · {latest?.label}</h2><p>Latest snapshot per subject. The line marks the 75% target.</p></div></div>
        {attendanceBars.length ? <BarChart data={attendanceBars} target={75} label={`Attendance by subject in ${latest?.label}`} /> : <p className="muted small">No attendance snapshots saved for this term yet.</p>}
      </section>

      <section className="stack" aria-labelledby="term-table">
        <h2 id="term-table">Semester summary</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">Semester</th><th scope="col" className="num">Credits</th><th scope="col" className="num">SGPA</th><th scope="col" className="num">CGPA after</th><th scope="col" className="num">Attendance</th></tr></thead>
            <tbody>
              {[...summary.terms].reverse().map(term => (
                <tr key={term.id}>
                  <th scope="row">{term.label}{!term.complete && <span className="badge badge-warning" style={{ marginLeft: 8 }}>Incomplete</span>}</th>
                  <td className="num">{term.totalCredits}</td>
                  <td className="num">{term.sgpa?.toFixed(2) ?? '—'}</td>
                  <td className="num">{term.cgpaAfter?.toFixed(2) ?? '—'}</td>
                  <td className="num">{term.attendancePercent !== null ? `${term.attendancePercent.toFixed(1)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
