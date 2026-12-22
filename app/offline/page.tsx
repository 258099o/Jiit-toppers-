import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };

/** Served by the service worker when there is no connection and the page was never opened before. */
export default function OfflinePage() {
  return (
    <main className="container" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card stack" style={{ maxWidth: 480 }}>
        <h1 className="h2">You&apos;re offline</h1>
        <p className="muted">This page hasn&apos;t been saved on this device yet. Pages you have opened before still work, along with everything you keep here: your timetable, exam plan, study tasks and CGPA predictor.</p>
        <ul className="stack stack-xs" style={{ margin: 0, paddingLeft: 18 }}>
          <li><a href="/timetable">Timetable</a></li>
          <li><a href="/mess">Mess menu</a></li>
          <li><a href="/exams">Exams</a></li>
          <li><a href="/academics?tab=forecast">CGPA predictor</a></li>
        </ul>
        <p className="tiny muted">Changes you make offline sync to your account when you&apos;re back online.</p>
      </div>
    </main>
  );
}
