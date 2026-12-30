'use client';

import { useMemo, useState } from 'react';
import { Coffee, Search, Sparkles, X } from 'lucide-react';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import { CAFE_MENU_SECTIONS, CAFE_META, filterCafeMenu } from '@/lib/mess/cafe-menu.mjs';

export function CafeMenuBoard() {
  const [query, setQuery] = useState('');
  const queryField = useEarlyTyping(query, setQuery);
  const [categoryId, setCategoryId] = useState<string>('all');
  const [under50, setUnder50] = useState(false);

  const visibleSections = useMemo(
    () => filterCafeMenu(CAFE_MENU_SECTIONS, { query, categoryId, under50 }),
    [query, categoryId, under50],
  );

  const totalMatches = useMemo(
    () => visibleSections.reduce((sum, section) => sum + section.items.length, 0),
    [visibleSections],
  );

  return (
    <div className="stack stack-lg">
      <section className="card cafe-shell stack" aria-labelledby="cafe-menu-title">
        <header className="cafe-hero">
          <div className="cafe-brand-pill">
            <Sparkles size={14} aria-hidden="true" />
            <span>{CAFE_META.title}</span>
          </div>
          <h2 id="cafe-menu-title" className="sr-only">
            Campus Cafe Menu
          </h2>
          <p className="cafe-subtitle">{CAFE_META.subtitle}</p>
        </header>

        <div className="cafe-controls">
          <label className="cafe-search" htmlFor="cafe-search-input">
            <Search size={16} aria-hidden="true" />
            <input
              ref={queryField}
              id="cafe-search-input"
              type="search"
              className="cafe-search-input"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search cafe items (Dosa, Momos, Chai, Samosa)…"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="cafe-search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          <button
            type="button"
            className={`chip cafe-under50${under50 ? ' is-active' : ''}`}
            onClick={() => setUnder50(prev => !prev)}
            aria-pressed={under50}
          >
            Under ₹50
          </button>
        </div>

        <div className="cafe-cats" role="group" aria-label="Filter cafe categories">
          <button
            type="button"
            className={`chip${categoryId === 'all' ? ' is-active' : ''}`}
            onClick={() => setCategoryId('all')}
            aria-pressed={categoryId === 'all'}
          >
            All ({CAFE_MENU_SECTIONS.reduce((n, s) => n + s.items.length, 0)})
          </button>
          {CAFE_MENU_SECTIONS.map(section => (
            <button
              key={section.id}
              type="button"
              className={`chip${categoryId === section.id ? ' is-active' : ''}`}
              onClick={() => setCategoryId(section.id)}
              aria-pressed={categoryId === section.id}
            >
              {section.title}
            </button>
          ))}
        </div>

        {visibleSections.length === 0 ? (
          <div className="cafe-empty">
            <Coffee size={24} aria-hidden="true" />
            <p>
              No items matched <strong>{query || 'your filters'}</strong>.
            </p>
            <button
              type="button"
              className="chip is-active"
              onClick={() => {
                setQuery('');
                setCategoryId('all');
                setUnder50(false);
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="cafe-sections-grid">
            {visibleSections.map(section => (
              <section key={section.id} className="cafe-section-card" aria-labelledby={`cafe-sec-${section.id}`}>
                <h3 id={`cafe-sec-${section.id}`} className="cafe-sec-head">
                  <span className="cafe-sec-badge" aria-hidden="true">
                    {section.number}
                  </span>
                  <span>{section.title}</span>
                  <span className="cafe-sec-count">{section.items.length}</span>
                </h3>
                <ul className="cafe-item-list">
                  {section.items.map(item => (
                    <li key={`${section.id}-${item.name}`} className="cafe-item-row">
                      <span className="cafe-item-name">{item.name}</span>
                      <span className="cafe-item-dots" aria-hidden="true" />
                      <strong className="cafe-item-price">{item.price}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <footer className="cafe-meta-strip">
          {CAFE_META.badges.map(badge => (
            <div key={badge.label} className="cafe-meta-pill">
              <span className="cafe-meta-label">{badge.label}</span>
              <strong className="cafe-meta-val">{badge.value}</strong>
            </div>
          ))}
          <div className="cafe-meta-count" aria-live="polite">
            Showing {totalMatches} item{totalMatches === 1 ? '' : 's'}
          </div>
        </footer>
      </section>
    </div>
  );
}
