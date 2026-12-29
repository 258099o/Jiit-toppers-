import Link from 'next/link';
import { BrandCrest } from '@/components/shell/brand-crest';

export default function NotFound() {
  return (
    <main className="gate-page">
      <div className="card gate-card">
        <BrandCrest size={64} />
        <p className="small muted">Page not found (404)</p>
        <h1>This gate leads nowhere.</h1>
        <p>We couldn’t find that page. The link may be old, or the page may have moved.</p>
        <div className="gate-actions"><Link className="btn btn-primary" href="/">Back to home</Link><Link className="btn btn-secondary" href="/dashboard">Open today</Link></div>
      </div>
    </main>
  );
}
