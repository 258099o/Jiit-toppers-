'use client';

import { useEffect, useState } from 'react';
import type { AuthStatus } from '@/lib/supabase/config';
import { JTHome } from './jt-home';
import { JTNavigation, type Section } from './jt-navigation';
import { JTWorkspace } from './jt-workspace';
import { HackathonDashboard } from './hackathon-dashboard';
import { AskAiPet } from './ask-ai-pet';

const VALID_SECTIONS: Set<string> = new Set([
  'home',
  'academics',
  'resources',
  'exams',
  'placements',
  'campus',
  'community',
  'hackathons',
]);

const footerLinks: { label: string; section: Section }[] = [
  { label: 'Home', section: 'home' },
  { label: 'Academics', section: 'academics' },
  { label: 'Study Vault', section: 'resources' },
  { label: 'Exam Center', section: 'exams' },
  { label: 'Placements', section: 'placements' },
  { label: 'Campus', section: 'campus' },
  { label: 'Community', section: 'community' },
  { label: 'Hackathons', section: 'hackathons' },
];

export function JIITToppersApp({ authStatus }: { authStatus: AuthStatus }) {
  const [section, setSection] = useState<Section>('home');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (VALID_SECTIONS.has(hash)) {
        setSection(hash as Section);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const navigate = (next: Section) => {
    setSection(next);
    if (typeof window !== 'undefined') {
      const nextUrl =
        next === 'home'
          ? `${window.location.pathname}${window.location.search}`
          : `${window.location.pathname}${window.location.search}#${next}`;
      window.history.replaceState(null, '', nextUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="jt-shell">
      <JTNavigation section={section} query={query} authStatus={authStatus} onNavigate={navigate} onQueryChange={setQuery} />
      <main className="jt-container">
        {section === 'home' ? (
          <JTHome onNavigate={navigate} />
        ) : section === 'hackathons' ? (
          <HackathonDashboard externalQuery={query} />
        ) : (
          <JTWorkspace section={section} query={query} />
        )}
      </main>
      <footer className="jt-footer">
        <div className="jt-container">
          <div>
            <strong>JIIT TOPPERS</strong>
            <p className="jt-footer-sub">Student-first academic workspace for JIIT Noida (Sector 62 &amp; Sector 128).</p>
          </div>
          <nav className="jt-footer-links" aria-label="Footer navigation">
            {footerLinks.map(link => (
              <button key={link.section} type="button" onClick={() => navigate(link.section)}>
                {link.label}
              </button>
            ))}
          </nav>
          <div className="jt-footer-external">
            <a href="https://www.jiit.ac.in/" target="_blank" rel="noopener noreferrer">Official JIIT</a>
            <a href="https://pyqjiit.rushilk.dev/" target="_blank" rel="noopener noreferrer">PYQJIIT</a>
            <span className="jt-footer-note">Student-led information is distinct from official institutional sources.</span>
          </div>
        </div>
      </footer>
      <AskAiPet currentSection={section} />
    </div>
  );
}
