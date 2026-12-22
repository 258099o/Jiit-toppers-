import Link from 'next/link';
import { primaryNav } from '@/lib/site/nav';

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack stack-sm">
            <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true">JT</span> JIIT Toppers</Link>
            <p className="muted small" style={{ maxWidth: '42ch' }}>
              A student-built academic workspace for JIIT Noida (Sector 62 &amp; Sector 128). Not an official university portal.
              Official information is always linked to its JIIT source.
            </p>
          </div>
          <div>
            <h4>Workspace</h4>
            <ul className="footer-links">
              <li><Link href="/dashboard">Dashboard</Link></li>
              {primaryNav.slice(0, 4).map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}
            </ul>
          </div>
          <div>
            <h4>Campus life</h4>
            <ul className="footer-links">
              {primaryNav.slice(4).map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}
              <li><Link href="/settings">Settings</Link></li>
            </ul>
          </div>
          <div>
            <h4>Sources</h4>
            <ul className="footer-links">
              <li><a href="https://www.jiit.ac.in/" target="_blank" rel="noopener noreferrer">Official JIIT website ↗</a></li>
              <li><a href="https://www.jiit.ac.in/latest-announcements" target="_blank" rel="noopener noreferrer">JIIT announcements ↗</a></li>
              <li><a href="https://pyqjiit.rushilk.dev/" target="_blank" rel="noopener noreferrer">PYQJIIT archive ↗</a></li>
              <li><a href="https://github.com/kaustubhdua/Jiit-toppers-" target="_blank" rel="noopener noreferrer">GitHub repository ↗</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {year} JIIT Toppers. Student-led and independent.</span>
          <span>Community content is moderated and labelled. Never share your Webkiosk password.</span>
        </div>
      </div>
    </footer>
  );
}
