'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, Search, X } from 'lucide-react';
import type { AuthStatus } from '@/lib/supabase/config';

export type Section = 'home' | 'academics' | 'resources' | 'exams' | 'placements' | 'campus' | 'community' | 'hackathons';

const sections: Section[] = ['academics', 'resources', 'exams', 'placements', 'campus', 'community', 'hackathons'];

export function JTNavigation({ section, query, authStatus, onNavigate, onQueryChange }: {
  section: Section;
  query: string;
  authStatus: AuthStatus;
  onNavigate: (section: Section) => void;
  onQueryChange: (query: string) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (item: Section) => {
    setMobileOpen(false);
    onNavigate(item);
  };

  return (
    <header className="jt-topbar">
      <div className="jt-container jt-nav">
        <button className="jt-brand" onClick={() => handleNav('home')} aria-label="JIIT Toppers home">
          <span className="jt-logo">JT</span>
          <span>
            <strong>JIIT TOPPERS</strong>
            <small>Your JIIT, in one place</small>
          </span>
        </button>

        <nav className="jt-nav-desktop" aria-label="Main navigation">
          {sections.map(item => (
            <button
              key={item}
              className={section === item ? 'active' : ''}
              aria-current={section === item ? 'page' : undefined}
              onClick={() => handleNav(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <label className="jt-search">
          <Search size={16} aria-hidden="true" />
          <input
            value={query}
            onChange={event => onQueryChange(event.target.value)}
            placeholder="Search JIIT"
            aria-label="Search JIIT Toppers"
          />
        </label>

        <div className="jt-account">
          {authStatus.reachable && authStatus.email
            ? (
              <>
                <Link className="jt-account-button" href="/account">Account</Link>
                <form action="/auth/sign-out" method="post">
                  <button className="jt-account-button" type="submit">Sign out</button>
                </form>
              </>
            )
            : (
              <Link className="jt-account-button" href="/sign-in">
                {authStatus.reachable ? 'Sign in' : authStatus.configured ? 'Sign-in status' : 'Set up sign-in'}
              </Link>
            )}
        </div>

        <button
          type="button"
          className="jt-mobile-toggle"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(prev => !prev)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="jt-mobile-overlay" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="jt-mobile-backdrop" onClick={() => setMobileOpen(false)} />
          <div className="jt-mobile-drawer">
            <div className="jt-mobile-drawer-head">
              <span className="jt-kicker">NAVIGATION</span>
              <button type="button" className="jt-mobile-close" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="jt-mobile-links">
              <button className={section === 'home' ? 'active' : ''} onClick={() => handleNav('home')}>Home</button>
              {sections.map(item => (
                <button
                  key={item}
                  className={section === item ? 'active' : ''}
                  aria-current={section === item ? 'page' : undefined}
                  onClick={() => handleNav(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
