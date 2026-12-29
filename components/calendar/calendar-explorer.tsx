'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  GraduationCap,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import type { CalendarEntry, EventKind } from '@/lib/calendar/jiit-calendar.mjs';
import { daysBetween } from '@/lib/calendar/jiit-calendar.mjs';
import {
  buildCalendarIcs,
  buildMonthCells,
  dateRange,
  fullDate,
  KIND,
  monthLabel,
  monthShortLabel,
  TERM_LABEL,
  weekday,
} from '@/lib/calendar/format';
import './fests.css';

type FilterKind = 'all' | 'exam' | 'off' | 'deadline' | 'classes_results' | 'event' | 'festival';
type FilterTerm = 'ALL' | CalendarEntry['term'];
type ViewMode = 'grid' | 'timeline';

const FILTER_OPTIONS: Array<{ id: FilterKind; label: string }> = [
  { id: 'all', label: 'All dates' },
  { id: 'exam', label: 'Exams & Tests' },
  { id: 'off', label: 'Holidays & Breaks' },
  { id: 'deadline', label: 'Deadlines' },
  { id: 'classes_results', label: 'Classes & Results' },
  { id: 'event', label: 'Campus Events' },
  { id: 'festival', label: 'Festivals & Days' },
];

const TERM_OPTIONS: Array<{ id: FilterTerm; label: string }> = [
  { id: 'ALL', label: 'All Terms' },
  { id: 'ODD', label: 'Odd Sem' },
  { id: 'EVEN', label: 'Even Sem' },
  { id: 'SUMMER', label: 'Summer' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function matchesKind(kind: EventKind, filter: FilterKind): boolean {
  if (filter === 'all') return true;
  if (filter === 'off') return kind === 'holiday' || kind === 'break';
  if (filter === 'classes_results') return kind === 'classes' || kind === 'results';
  return kind === filter;
}

/** A day has room for two titles: exams first, then what happens only that day, then long ranges. */
const cellRank = (e: CalendarEntry) => (e.kind === 'exam' ? 0 : !e.end || e.end === e.start ? 1 : 2);

function monthsOfEntry(entry: CalendarEntry): string[] {
  const startYm = entry.start.slice(0, 7);
  const endYm = (entry.end ?? entry.start).slice(0, 7);
  if (startYm === endYm) return [startYm];
  const out: string[] = [];
  let [y, m] = startYm.split('-').map(Number);
  const [ey, em] = endYm.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

function activeTermLabel(today: string, entries: CalendarEntry[]): string {
  const ongoing = entries.find(e => e.start <= today && (e.end ?? e.start) >= today);
  if (ongoing) return TERM_LABEL[ongoing.term];
  if (today < '2027-01-01') return 'Odd Semester 2026';
  if (today < '2027-06-01') return 'Even Semester 2027';
  return 'Summer Term 2027';
}

function EventRow({ entry, today }: { entry: CalendarEntry; today: string }) {
  const end = entry.end ?? entry.start;
  const past = end < today;
  const now = entry.start <= today && end >= today;
  const days = daysBetween(today, entry.start);
  const span = daysBetween(entry.start, end) + 1;

  return (
    <li className={`cal-event cal-kind-${entry.kind}${past ? ' is-past' : ''}${now ? ' is-now' : ''}`}>
      <div className="cal-date-pill" aria-label={dateRange(entry)}>
        <strong>{dateRange(entry)}</strong>
        <span className="tiny muted">
          {span > 1 ? `${span} days` : weekday(entry.start)}
        </span>
      </div>
      <div className="cal-event-body">
        <div className="cal-event-head">
          {entry.href ? <Link href={entry.href} className="cal-event-title cal-event-link">{entry.title}</Link> : <span className="cal-event-title">{entry.title}</span>}
          {now && <span className="cal-live-dot">Ongoing</span>}
          {!now && !past && days <= 14 && (
            <span className="cal-soon-pill">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days}d`}</span>
          )}
        </div>
        <div className="cal-event-meta">
          <span className={`badge ${KIND[entry.kind].badge}`}>{KIND[entry.kind].label}</span>
          <span className="cal-term-tag">{TERM_LABEL[entry.term]}</span>
        </div>
      </div>
    </li>
  );
}

export function CalendarExplorer({
  today,
  entries,
  everything,
  source,
  festival,
}: {
  today: string;
  /** JIIT's own calendar, for the summary. */
  entries: CalendarEntry[];
  /** The same with every fest and festival, for the calendar itself. */
  everything: CalendarEntry[];
  source: { label: string; url: string; page: string; checked: string };
  festival: { name: string; wish: string } | null;
}) {
  const allMonths = useMemo(() => {
    const activeYm = today.slice(0, 7);
    const months = Array.from(new Set(everything.flatMap(monthsOfEntry))).sort();
    const currentAndUpcoming = months.filter(m => m >= activeYm);
    return currentAndUpcoming.length > 0 ? currentAndUpcoming : months;
  }, [everything, today]);

  const currentYm = today.slice(0, 7);
  const defaultMonth = allMonths.includes(currentYm)
    ? currentYm
    : allMonths.find(m => m >= currentYm) ?? allMonths[allMonths.length - 1];

  const [kindFilter, setKindFilter] = useState<FilterKind>('all');
  const [termFilter, setTermFilter] = useState<FilterTerm>('ALL');
  const [query, setQuery] = useState('');
  const queryField = useEarlyTyping(query, setQuery);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [hidePast, setHidePast] = useState(false);
  const [activeMonth, setActiveMonth] = useState(defaultMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(
    today.slice(0, 7) === defaultMonth ? today : null,
  );
  const [exported, setExported] = useState(false);
  const monthNavRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const activeChip = monthNavRef.current?.querySelector<HTMLElement>('.chip.is-active');
    activeChip?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
  }, [activeMonth, viewMode]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(
    () =>
      everything.filter(entry => {
        if (!matchesKind(entry.kind, kindFilter)) return false;
        if (termFilter !== 'ALL' && entry.term !== termFilter) return false;
        if (hidePast && (entry.end ?? entry.start) < today) return false;
        if (normalizedQuery) {
          const haystack = `${entry.title} ${KIND[entry.kind].label} ${TERM_LABEL[entry.term]}`.toLowerCase();
          if (!haystack.includes(normalizedQuery)) return false;
        }
        return true;
      }),
    [everything, kindFilter, termFilter, hidePast, today, normalizedQuery],
  );

  const kindCounts = useMemo(() => {
    const base = everything.filter(e => {
      if (termFilter !== 'ALL' && e.term !== termFilter) return false;
      if (hidePast && (e.end ?? e.start) < today) return false;
      return true;
    });
    return {
      all: base.length,
      exam: base.filter(e => matchesKind(e.kind, 'exam')).length,
      off: base.filter(e => matchesKind(e.kind, 'off')).length,
      deadline: base.filter(e => matchesKind(e.kind, 'deadline')).length,
      classes_results: base.filter(e => matchesKind(e.kind, 'classes_results')).length,
      event: base.filter(e => matchesKind(e.kind, 'event')).length,
      festival: base.filter(e => matchesKind(e.kind, 'festival')).length,
    };
  }, [everything, termFilter, hidePast, today]);

  const nowEntries = useMemo(
    () => entries.filter(e => e.start <= today && (e.end ?? e.start) >= today),
    [entries, today],
  );

  const nextExam = useMemo(
    () => entries.find(e => e.kind === 'exam' && (e.end ?? e.start) >= today),
    [entries, today],
  );

  const nextOff = useMemo(
    () => entries.find(e => (e.kind === 'holiday' || e.kind === 'break') && (e.end ?? e.start) >= today),
    [entries, today],
  );

  const remainingCount = useMemo(
    () => entries.filter(e => (e.end ?? e.start) >= today).length,
    [entries, today],
  );

  const monthCells = useMemo(() => buildMonthCells(activeMonth), [activeMonth]);

  const activeMonthEntries = useMemo(
    () => filteredEntries.filter(e => monthsOfEntry(e).includes(activeMonth)),
    [filteredEntries, activeMonth],
  );

  const selectedDayEntries = useMemo(() => {
    if (!selectedDay) return activeMonthEntries;
    return activeMonthEntries.filter(e => e.start <= selectedDay && (e.end ?? e.start) >= selectedDay);
  }, [activeMonthEntries, selectedDay]);

  const timelineGroups = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of filteredEntries) {
      for (const ym of monthsOfEntry(entry)) {
        if (!map.has(ym)) map.set(ym, []);
        map.get(ym)!.push(entry);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredEntries]);

  function handleSelectMonth(ym: string) {
    setActiveMonth(ym);
    setSelectedDay(ym === currentYm ? today : null);
  }

  function handleJumpToday() {
    setActiveMonth(defaultMonth);
    setSelectedDay(defaultMonth === currentYm ? today : null);
  }

  function handleStepMonth(delta: number) {
    const idx = allMonths.indexOf(activeMonth);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < allMonths.length) {
      handleSelectMonth(allMonths[nextIdx]);
    }
  }

  function handleExportIcs() {
    const ics = buildCalendarIcs(filteredEntries.length > 0 ? filteredEntries : everything);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'jiit-academic-calendar-2026-27.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2600);
  }

  const nextExamDays = nextExam ? Math.max(0, daysBetween(today, nextExam.start)) : null;
  const nextOffDays = nextOff ? Math.max(0, daysBetween(today, nextOff.start)) : null;
  const activeIdx = allMonths.indexOf(activeMonth);

  return (
    <div className="cal-shell stack stack-lg">
      {/* Summary telemetry banner */}
      <section className="card card-ornate cal-hero stack" aria-label="Academic calendar overview">
        <div className="cal-hero-head">
          <div className="cal-hero-meta">
            <span className="cal-today-pill">
              <CalendarDays size={15} aria-hidden="true" />
              Today · {fullDate(today)}
            </span>
            <span className="cal-term-pill">
              <GraduationCap size={15} aria-hidden="true" />
              {activeTermLabel(today, entries)}
            </span>
            {festival && (
              <span className="cal-festival-pill">
                <Sparkles size={14} aria-hidden="true" />
                {festival.name}
              </span>
            )}
          </div>
          <div className="cal-hero-actions">
            <button type="button" className="btn btn-sm" onClick={handleExportIcs}>
              {exported ? <Check size={15} aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
              {exported ? 'Exported .ics' : 'Export .ics'}
            </button>
            <a href={source.url} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary">
              Official PDF
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="cal-kpis">
          <div className="cal-kpi cal-kpi-gold">
            <span className="cal-kpi-label">Active today</span>
            <strong className="cal-kpi-value">
              {nowEntries.length > 0 ? nowEntries[0].title : 'Regular semester day'}
            </strong>
            <span className="cal-kpi-sub">
              {nowEntries.length > 1
                ? `+${nowEntries.length - 1} more ongoing`
                : nowEntries.length === 1
                  ? `${dateRange(nowEntries[0])} · ${KIND[nowEntries[0].kind].label}`
                  : 'No break or exam window today'}
            </span>
          </div>

          <button
            type="button"
            className="cal-kpi cal-kpi-crimson"
            onClick={() => {
              if (nextExam) {
                setViewMode('grid');
                handleSelectMonth(nextExam.start.slice(0, 7));
                setSelectedDay(nextExam.start);
              }
            }}
          >
            <span className="cal-kpi-label">Next exam / test</span>
            <strong className="cal-kpi-value">
              {nextExamDays === null ? 'None left' : nextExamDays === 0 ? 'Happening now' : `${nextExamDays} days`}
            </strong>
            <span className="cal-kpi-sub">
              {nextExam ? `${nextExam.title} · ${dateRange(nextExam)}` : 'Academic year completed'}
            </span>
          </button>

          <button
            type="button"
            className="cal-kpi cal-kpi-green"
            onClick={() => {
              if (nextOff) {
                setViewMode('grid');
                handleSelectMonth(nextOff.start.slice(0, 7));
                setSelectedDay(nextOff.start);
              }
            }}
          >
            <span className="cal-kpi-label">Next holiday / break</span>
            <strong className="cal-kpi-value">
              {nextOffDays === null ? 'None left' : nextOffDays === 0 ? 'Ongoing now' : `${nextOffDays} days`}
            </strong>
            <span className="cal-kpi-sub">
              {nextOff ? `${nextOff.title} · ${dateRange(nextOff)}` : 'Check next semester list'}
            </span>
          </button>

          <div className="cal-kpi cal-kpi-blue">
            <span className="cal-kpi-label">Remaining milestones</span>
            <strong className="cal-kpi-value">{remainingCount} dates</strong>
            <span className="cal-kpi-sub">
              {entries.length} total dates · Checked {fullDate(source.checked)}
            </span>
          </div>
        </div>
      </section>

      {/* Interactive workspace */}
      <section className="card cal-workspace stack" aria-label="Interactive academic calendar">
        <div className="cal-toolbar">
          <div className="cal-search-wrap">
            <Search size={16} className="cal-search-icon" aria-hidden="true" />
            <input
              ref={queryField}
              type="search"
              className="input cal-search-input"
              placeholder="Search exams, holidays, fests, festivals…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              aria-label="Search academic calendar"
            />
            {query && (
              <button
                type="button"
                className="cal-search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="cal-toolbar-right">
            <label className="place-batch-wrap">
              <span className="sr-only">Academic term</span>
              <select
                className="select place-batch-select"
                value={termFilter}
                onChange={e => setTermFilter(e.target.value as FilterTerm)}
              >
                {TERM_OPTIONS.map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="chip"
              aria-pressed={hidePast}
              onClick={() => setHidePast(v => !v)}
            >
              <Clock size={14} aria-hidden="true" />
              {hidePast ? 'Upcoming only' : 'Hide past dates'}
            </button>

            <div className="seg" role="group" aria-label="Calendar view">
              <button
                type="button"
                className="seg-item"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={14} aria-hidden="true" />
                Month
              </button>
              <button
                type="button"
                className="seg-item"
                aria-pressed={viewMode === 'timeline'}
                onClick={() => setViewMode('timeline')}
              >
                <List size={14} aria-hidden="true" />
                Full year
              </button>
            </div>
          </div>
        </div>

        <div className="cal-filter-row">
          <div className="chip-group" role="group" aria-label="Filter calendar categories">
            {FILTER_OPTIONS.map(f => (
              <button
                key={f.id}
                type="button"
                className="chip"
                aria-pressed={kindFilter === f.id}
                onClick={() => setKindFilter(f.id)}
              >
                {f.label}
                <span className="chip-count">{kindCounts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'grid' ? (
          <div className="cal-month-view stack">
            {/* Month picker bar */}
            <div className="cal-month-bar">
              <div className="cal-month-nav">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleStepMonth(-1)}
                  disabled={activeIdx <= 0}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <h2 className="h3 cal-month-heading">{monthLabel(activeMonth)}</h2>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleStepMonth(1)}
                  disabled={activeIdx >= allMonths.length - 1}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="row" style={{ gap: 8 }}>
                {activeMonth !== defaultMonth && (
                  <button type="button" className="btn btn-sm btn-primary" onClick={handleJumpToday}>
                    Jump to current month
                  </button>
                )}
                {selectedDay && (
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedDay(null)}>
                    Show full month ({activeMonthEntries.length})
                  </button>
                )}
              </div>
            </div>

            <nav ref={monthNavRef} className="chip-group cal-months" aria-label="Select month">
              {allMonths.map(m => {
                const count = filteredEntries.filter(e => monthsOfEntry(e).includes(m)).length;
                return (
                  <button
                    key={m}
                    type="button"
                    className={`chip${activeMonth === m ? ' is-active' : ''}${m === currentYm ? ' is-current-month' : ''}`}
                    aria-current={activeMonth === m ? 'date' : undefined}
                    onClick={() => handleSelectMonth(m)}
                  >
                    {monthShortLabel(m)}
                    {count > 0 && <span className="chip-count">{count}</span>}
                  </button>
                );
              })}
            </nav>

            <div className="cal-split">
              {/* 7-column visual calendar grid */}
              <div className="cal-board" role="region" aria-label={`${monthLabel(activeMonth)} grid`}>
                <div className="cal-weekdays" aria-hidden="true">
                  {WEEKDAYS.map(d => (
                    <span key={d} className={`cal-weekday${d === 'Sun' ? ' is-sun' : ''}`}>
                      {d}
                    </span>
                  ))}
                </div>
                <div className="cal-cells">
                  {monthCells.map(cell => {
                    const dayEvents = filteredEntries.filter(
                      e => e.start <= cell.ymd && (e.end ?? e.start) >= cell.ymd,
                    ).sort((a, b) => cellRank(a) - cellRank(b));
                    const isToday = cell.ymd === today;
                    const isSelected = selectedDay === cell.ymd;
                    const isWeekend = cell.dow === 0 || cell.dow === 6;

                    return (
                      <button
                        key={cell.ymd}
                        type="button"
                        className={[
                          'cal-cell',
                          cell.inMonth ? '' : 'is-outside',
                          isWeekend ? 'is-weekend' : '',
                          isToday ? 'is-today' : '',
                          isSelected ? 'is-selected' : '',
                          dayEvents.length > 0 ? 'has-events' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          if (!cell.inMonth) {
                            const targetMonth = cell.ymd.slice(0, 7);
                            if (allMonths.includes(targetMonth)) {
                              setActiveMonth(targetMonth);
                            }
                          }
                          setSelectedDay(prev => (prev === cell.ymd ? null : cell.ymd));
                        }}
                        aria-label={`${fullDate(cell.ymd)}${dayEvents.length ? `, ${dayEvents.length} events` : ''}`}
                        aria-pressed={isSelected}
                      >
                        <span className="cal-cell-top">
                          <span className="cal-cell-num">{cell.day}</span>
                          {isToday && <span className="cal-today-tag">Today</span>}
                        </span>

                        {dayEvents.length > 0 && (
                          <>
                            <span className="cal-cell-pills" aria-hidden="true">
                              {dayEvents.slice(0, 2).map((ev, i) => (
                                <span key={`${ev.start}-${ev.title}-${i}`} className={`cal-cell-pill cal-pill-${ev.kind}`}>
                                  {ev.title}
                                </span>
                              ))}
                              {dayEvents.length > 2 && (
                                <span className="cal-cell-more">+{dayEvents.length - 2} more</span>
                              )}
                            </span>
                            <span className="cal-cell-dots" aria-hidden="true">
                              {dayEvents.slice(0, 3).map((ev, i) => (
                                <span key={`${ev.start}-${i}`} className={`cal-dot cal-dot-${ev.kind}`} />
                              ))}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="cal-legend" aria-label="Color legend">
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-exam" />Exam</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-holiday" />Holiday</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-break" />Break</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-deadline" />Deadline</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-results" />Results</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-classes" />Classes</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-event" />Event</span>
                  <span className="cal-legend-item"><i className="cal-dot cal-dot-festival" />Festival</span>
                </div>
              </div>

              {/* Right agenda drawer */}
              <aside className="cal-agenda" aria-label="Month and selected day schedule">
                <div className="cal-agenda-head">
                  <div>
                    <h3 className="h4" style={{ margin: 0 }}>
                      {selectedDay ? fullDate(selectedDay) : `${monthLabel(activeMonth)} schedule`}
                    </h3>
                    <p className="tiny muted" style={{ margin: '2px 0 0' }}>
                      {selectedDay
                        ? `${selectedDayEntries.length} ${selectedDayEntries.length === 1 ? 'entry' : 'entries'} on this date`
                        : `${activeMonthEntries.length} ${activeMonthEntries.length === 1 ? 'entry' : 'entries'} this month · Click a day to focus`}
                    </p>
                  </div>
                </div>

                {selectedDayEntries.length === 0 ? (
                  <div className="cal-empty-inline">
                    <p className="small muted" style={{ margin: 0 }}>
                      {selectedDay
                        ? 'Nothing on the calendar on this date.'
                        : 'No matching entries in this month.'}
                    </p>
                    {selectedDay && activeMonthEntries.length > 0 && (
                      <button type="button" className="btn btn-sm" onClick={() => setSelectedDay(null)}>
                        View all {activeMonthEntries.length} dates in {monthShortLabel(activeMonth)}
                      </button>
                    )}
                  </div>
                ) : (
                  <ul className="cal-event-list">
                    {selectedDayEntries.map(entry => (
                      <EventRow
                        key={`${entry.start}-${entry.kind}-${entry.title}`}
                        entry={entry}
                        today={today}
                      />
                    ))}
                  </ul>
                )}
              </aside>
            </div>
          </div>
        ) : (
          /* Full year timeline grid */
          <div className="stack">
            {timelineGroups.length === 0 ? (
              <div className="cal-empty-inline">
                <p className="small muted" style={{ margin: 0 }}>No calendar events match these filters.</p>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setKindFilter('all');
                    setTermFilter('ALL');
                    setQuery('');
                    setHidePast(false);
                  }}
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="cal-year-grid">
                {timelineGroups.map(([ym, list]) => {
                  const isCurrent = ym === currentYm;
                  const isPastMonth = ym < currentYm;
                  return (
                    <section
                      key={ym}
                      id={`m-${ym}`}
                      className={`card card-tight stack cal-month-card${isCurrent ? ' is-current' : ''}${isPastMonth ? ' is-past' : ''}`}
                      aria-labelledby={`ym-${ym}`}
                    >
                      <div className="cal-month-card-head">
                        <h2 id={`ym-${ym}`} className="h4" style={{ margin: 0 }}>
                          {monthLabel(ym)}
                        </h2>
                        <div className="row" style={{ gap: 6 }}>
                          {isCurrent && <span className="badge badge-warm">Current</span>}
                          <span className="cal-term-tag">{list.length} {list.length === 1 ? 'date' : 'dates'}</span>
                        </div>
                      </div>
                      <ul className="cal-event-list">
                        {list.map(entry => (
                          <EventRow
                            key={`${ym}-${entry.start}-${entry.kind}-${entry.title}`}
                            entry={entry}
                            today={today}
                          />
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
