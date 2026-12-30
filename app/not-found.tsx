import Link from 'next/link';
import { OwlFigure } from '@/components/assistant/topper-pet';

export default function NotFound() {
  return (
    <main className="gate-page">
      <div className="card gate-card">
        {/* Topper looks puzzled; the figure is decoration, so it is hidden from screen readers. */}
        <span className="topper-button gate-owl" data-mood="think"><OwlFigure mood="think" /></span>
        <p className="small muted">Page not found (404)</p>
        <h1>This gate leads nowhere.</h1>
        <p>We couldn’t find that page. The link may be old, or the page may have moved.</p>
        <div className="gate-actions"><Link className="btn btn-primary" href="/">Back to home</Link><Link className="btn btn-secondary" href="/dashboard">Open today</Link></div>
      </div>
    </main>
  );
}
