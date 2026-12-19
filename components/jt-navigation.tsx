'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, Search, X } from 'lucide-react';
import type { AuthStatus } from '@/lib/supabase/config';

export type Section = 'home' | 'academics' | 'resources' | 'exams' | 'placements' | 'campus' | 'community' | 'hackathons';

const sections: Section[] = ['academics', 'resources', 'exams', 'placements', 'campus', 'community', 'hackathons'];

const quickJumpItems: { title: string; subtitle: string; tag: string; section: Section; keywords: string }[] = [
  { title: 'Verified Hackathons', subtitle: 'SIH, NCR & JIIT campus sprints', tag: 'Hackathons', section: 'hackathons', keywords: 'hackathon sih icpc coding sprint event team' },
  { title: '75% Attendance & SGPA', subtitle: 'Skip buffer, SGPA & CGPA calculators', tag: 'Academics', section: 'academics', keywords: 'attendance gpa sgpa cgpa grades calculator 75' },
  { title: 'Study Vault & PYQs', subtitle: 'PYQJIIT archive & saved study links', tag: 'Resources', section: 'resources', keywords: 'pyq notes papers vault study subjects' },
  { title: 'Exam & .ICS Planner', subtitle: 'T1/T2/T3 dates & calendar export', tag: 'Exams', section: 'exams', keywords: 'exam schedule calendar ics datesheet t1 t2 t3' },
  { title: 'Placements & Prep', subtitle: 'OA tracker & interview notes', tag: 'Career', section: 'placements', keywords: 'placement internship career oa resume dsa' },
  { title: 'Campus & Shuttle', subtitle: 'Sector 62 ↔ 128 transit & guide', tag: 'Campus', section: 'campus', keywords: 'campus sector 62 128 shuttle metro hostel library' },
  { title: 'Student Community', subtitle: 'Societies, clubs & team finder', tag: 'Hubs', section: 'community', keywords: 'club hub community osdc ieee knuth' },
];

export function JTNavigation({ section, query, authStatus, onNavigate, onQueryChange }: {
  section: Section;
  query: string;
  authStatus: AuthStatus;
  onNavigate: (section: Section) => void;
  onQueryChange: (query: string) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (event.key === 'Escape') {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const quickMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return quickJumpItems
      .filter(item => `${item.title} ${item.subtitle} ${item.tag} ${item.keywords}`.toLowerCase().includes(q))
      .slice(0, 5);
  }, [query]);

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

        <div
          className="jt-search-wrap"
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setSearchFocused(false);
            }
          }}
        >
          <label className="jt-search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchInputRef}
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={event => {
                onQueryChange(event.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' && quickMatches.length > 0) {
                  event.preventDefault();
                  setSearchFocused(false);
                  handleNav(quickMatches[0].section);
                }
              }}
              placeholder="Search JIIT"
              aria-label="Search JIIT Toppers"
            />
            <span className="jt-search-kbd" aria-hidden="true">⌘K</span>
          </label>
          {searchFocused && quickMatches.length > 0 && (
            <div className="jt-quick-menu" role="listbox" aria-label="Quick navigation matches">
              {quickMatches.map(item => (
                <button
                  key={item.title}
                  type="button"
                  role="option"
                  aria-selected={section === item.section}
                  className="jt-quick-item"
                  onClick={() => {
                    setSearchFocused(false);
                    handleNav(item.section);
                  }}
                >
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.subtitle}</small>
                  </span>
                  <span className="jt-quick-tag">{item.tag}</span>
                </button>
              ))}
            </div>
          )}
        </div>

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
