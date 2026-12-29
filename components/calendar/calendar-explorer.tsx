'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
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
  SlidersHorizontal,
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
import { layoutWeek } from '@/lib/calendar/month-layout.mjs';
import './fests.css';
import './almanac.css';

type FilterTerm = 'ALL' | CalendarEntry['term'];
type ViewMode = 'grid' | 'timeline';

/** One filter for each kind of date, in the order students look for them. */
const KIND_OPTIONS: Array<{ id: EventKind; label: string }> = [
  { id: 'exam', label: 'Exams' },
  { id: 'holiday', label: 'Holidays' },
  { id: 'break', label: 'Breaks' },
  { id: 'event', label: 'Events' },
  { id: 'festival', label: 'Festivals' },
  { id: 'deadline', label: 'Deadlines' },
  { id: 'results', label: 'Results' },
  { id: 'classes', label: 'Classes' },
];

const TERM_OPTIONS: Array<{ id: FilterTerm; label: string }> = [
  { id: 'ALL', label: 'All Terms' },
  { id: 'ODD', label: 'Odd Sem' },
  { id: 'EVEN', label: 'Even Sem' },
  { id: 'SUMMER', label: 'Summer' },
];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Whether any day of the entry is that weekday (0 is Sunday). */
function fallsOn(entry: CalendarEntry, dow: number): boolean {
  const first = new Date(`${entry.start}T00:00:00Z`).getUTCDay();
  return (dow - first + 7) % 7 <= daysBetween(entry.start, entry.end ?? entry.start);
}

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
    <li className={`cal-event kind-${entry.kind}${past ? ' is-past' : ''}${now ? ' is-now' : ''}`}>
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
  nextFest,
}: {
  today: string;
  /** JIIT's own calendar, for the summary. */
  entries: CalendarEntry[];
  /** The same with every fest and festival, for the calendar itself. */
  everything: CalendarEntry[];
  source: { label: string; url: string; page: string; checked: string };
  festival: { name: string; wish: string } | null;
  /** The next fest or festival, for the summary. */
  nextFest: { name: string; href: string; when: string; date: string } | null;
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

  /** The kinds to show. Empty means every kind. */
  const [kinds, setKinds] = useState<EventKind[]>([]);
  const [termFilter, setTermFilter] = useState<FilterTerm>('ALL');
  /** Weekday to show, 0 for Sunday, or null for any. */
  const [dow, setDow] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const queryField = useEarlyTyping(query, setQuery);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [hidePast, setHidePast] = useState(false);
  const [activeMonth, setActiveMonth] = useState(defaultMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(
    today.slice(0, 7) === defaultMonth ? today : null,
  );
  /** On phones the pickers stay folded until asked for. */
  const [showFilters, setShowFilters] = useState(false);
  const [exported, setExported] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(
    () =>
      everything.filter(entry => {
        if (kinds.length > 0 && !kinds.includes(entry.kind)) return false;
        if (termFilter !== 'ALL' && entry.term !== termFilter) return false;
        if (dow !== null && !fallsOn(entry, dow)) return false;
        if (hidePast && (entry.end ?? entry.start) < today) return false;
        if (normalizedQuery) {
          const haystack = `${entry.title} ${KIND[entry.kind].label} ${TERM_LABEL[entry.term]}`.toLowerCase();
          if (!haystack.includes(normalizedQuery)) return false;
        }
        return true;
      }),
    [everything, kinds, termFilter, dow, hidePast, today, normalizedQuery],
  );

  const kindCounts = useMemo(() => {
    const base = everything.filter(e => {
      if (termFilter !== 'ALL' && e.term !== termFilter) return false;
      if (dow !== null && !fallsOn(e, dow)) return false;
      if (hidePast && (e.end ?? e.start) < today) return false;
      return true;
    });
    const counts = new Map<EventKind, number>();
    for (const e of base) counts.set(e.kind, (counts.get(e.kind) ?? 0) + 1);
    return { all: base.length, of: (kind: EventKind) => counts.get(kind) ?? 0 };
  }, [everything, termFilter, dow, hidePast, today]);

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

  const weeks = useMemo(() => {
    const cells = buildMonthCells(activeMonth);
    return Array.from({ length: cells.length / 7 }, (_, i) => {
      const days = cells.slice(i * 7, i * 7 + 7);
      return { days, ...layoutWeek(days.map(d => d.ymd), filteredEntries) };
    });
  }, [activeMonth, filteredEntries]);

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

  /** The first later month with something to show, for when this one has nothing. */
  const nextMatch = activeMonthEntries.length === 0
    ? timelineGroups.find(([ym]) => ym > activeMonth && allMonths.includes(ym))?.[0] ?? null
    : null;

  function toggleKind(kind: EventKind) {
    setKinds(list => list.includes(kind) ? list.filter(k => k !== kind) : [...list, kind]);
    setSelectedDay(null);
  }

  function handleSelectMonth(ym: string) {
    setActiveMonth(ym);
    setSelectedDay(ym === currentYm ? today : null);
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
  const filtersOn = [dow !== null, termFilter !== 'ALL', hidePast].filter(Boolean).length;
  const exportButton = (
    <button type="button" className="btn btn-sm" onClick={handleExportIcs}>
      {exported ? <Check size={15} aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
      {exported ? 'Exported .ics' : 'Export .ics'}
    </button>
  );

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
            {exportButton}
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

          {nextFest && (
            <Link href={nextFest.href} className="cal-kpi cal-kpi-blue">
              <span className="cal-kpi-label">Next fest or festival</span>
              <strong className="cal-kpi-value">{nextFest.name}</strong>
              <span className="cal-kpi-sub">{nextFest.when} · {nextFest.date}</span>
            </Link>
          )}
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
              placeholder="Search dates and fests…"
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

          <button type="button" className="btn btn-sm almanac-filters" aria-expanded={showFilters} aria-controls="cal-pick" onClick={() => setShowFilters(v => !v)}>
            <SlidersHorizontal size={15} aria-hidden="true" /> Filters{filtersOn > 0 && ` (${filtersOn})`}
          </button>

          <div className="cal-toolbar-right">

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

        <div id="cal-pick" className={`almanac-pick${showFilters ? ' is-open' : ''}`} role="group" aria-label="Pick a month, day or date">
          <label>
            Month
            <select aria-label="Month"
              className="select"
              value={viewMode === 'grid' ? activeMonth : ''}
              onChange={e => {
                if (!e.target.value) return setViewMode('timeline');
                setViewMode('grid');
                handleSelectMonth(e.target.value);
                if (dow !== null) setSelectedDay(null);
              }}
            >
              <option value="">All months</option>
              {allMonths.map(m => <option key={m} value={m}>{monthShortLabel(m)}</option>)}
            </select>
          </label>
          <label>
            Day
            <select aria-label="Day"
              className="select"
              value={dow ?? ''}
              onChange={e => {
                setDow(e.target.value === '' ? null : Number(e.target.value));
                setSelectedDay(null);
              }}
            >
              <option value="">Any day</option>
              {DAY_NAMES.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </label>
          <label>
            Date
            <select aria-label="Date"
              className="select"
              value={viewMode === 'grid' && selectedDay?.startsWith(activeMonth) ? selectedDay : ''}
              onChange={e => {
                setViewMode('grid');
                setDow(null);
                setSelectedDay(e.target.value || null);
              }}
            >
              <option value="">Any date</option>
              {weeks.flatMap(week => week.days).filter(day => day.inMonth).map(day => (
                <option key={day.ymd} value={day.ymd}>{day.day} {WEEKDAYS[day.dow]}</option>
              ))}
            </select>
          </label>
          <label>
            Semester
            <select aria-label="Semester" className="select" value={termFilter} onChange={e => setTermFilter(e.target.value as FilterTerm)}>
              {TERM_OPTIONS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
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
          {(dow !== null || (viewMode === 'grid' && selectedDay !== null) || termFilter !== 'ALL') && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setDow(null); setSelectedDay(null); setTermFilter('ALL'); }}>
              <X size={14} aria-hidden="true" /> Clear
            </button>
          )}
        </div>

        {/* Each filter carries its colour, so the row is the calendar's colour key too. */}
        <div className="almanac-kinds" role="group" aria-label="Show only">
          <button type="button" className="chip" aria-pressed={kinds.length === 0} onClick={() => setKinds([])}>
            All<span className="chip-count">{kindCounts.all}</span>
          </button>
          {KIND_OPTIONS.map(k => (
            <button key={k.id} type="button" className={`chip kind-${k.id}`} aria-pressed={kinds.includes(k.id)} onClick={() => toggleKind(k.id)}>
              <i aria-hidden="true" />{k.label}<span className="chip-count">{kindCounts.of(k.id)}</span>
            </button>
          ))}
        </div>

        {viewMode === 'grid' ? (
          <div className="cal-month-view stack">
            <div className="almanac-split">
              <div className="almanac" role="region" aria-label={`${monthLabel(activeMonth)} grid`}>
                <div className="almanac-plate">
                  <button type="button" className="almanac-step" onClick={() => handleStepMonth(-1)} disabled={activeIdx <= 0} aria-label="Previous month">
                    <ChevronLeft size={20} aria-hidden="true" />
                  </button>
                  <div aria-live="polite">
                    <h2>{monthLabel(activeMonth)}</h2>
                    <p>{activeMonthEntries.length} {activeMonthEntries.length === 1 ? 'date' : 'dates'} this month</p>
                  </div>
                  <button type="button" className="almanac-step" onClick={() => handleStepMonth(1)} disabled={activeIdx >= allMonths.length - 1} aria-label="Next month">
                    <ChevronRight size={20} aria-hidden="true" />
                  </button>
                </div>
                <div className="almanac-weekdays" aria-hidden="true">
                  {WEEKDAYS.map(d => <span key={d}>{d}</span>)}
                </div>
                {weeks.map(week => (
                  <div
                    key={week.days[0].ymd}
                    className="almanac-week"
                    style={{ gridTemplateRows: `34px ${week.lanes ? `repeat(${week.lanes}, auto) ` : ''}minmax(${week.more.some(Boolean) ? 22 : 6}px, 1fr)` }}
                  >
                    {week.days.map((cell, i) => {
                      const titles = filteredEntries.filter(e => e.start <= cell.ymd && (e.end ?? e.start) >= cell.ymd);
                      const isSelected = selectedDay === cell.ymd;
                      return (
                        <button
                          key={cell.ymd}
                          type="button"
                          style={{ gridColumn: i + 1 }}
                          className={[
                            'almanac-day',
                            cell.inMonth ? '' : 'is-outside',
                            i === 0 || i === 6 ? 'is-weekend' : '',
                            i === 0 || titles.some(e => e.kind === 'holiday') ? 'is-off' : '',
                            cell.ymd === today ? 'is-today' : '',
                            isSelected ? 'is-selected' : '',
                            dow === i ? 'is-picked' : '',
                          ].filter(Boolean).join(' ')}
                          onClick={() => {
                            const month = cell.ymd.slice(0, 7);
                            if (!cell.inMonth && allMonths.includes(month)) setActiveMonth(month);
                            setSelectedDay(prev => (prev === cell.ymd ? null : cell.ymd));
                          }}
                          aria-label={[`${fullDate(cell.ymd)}${cell.ymd === today ? ', today' : ''}`, ...titles.map(e => e.title)].join(', ')}
                          aria-pressed={isSelected}
                        >
                          <span className="almanac-num">{cell.day}</span>
                          {week.more[i] > 0 && <span className="almanac-more">+{week.more[i]} more</span>}
                        </button>
                      );
                    })}
                    {week.bars.map(bar => (
                      <span
                        key={`${bar.entry.start}-${bar.entry.title}`}
                        aria-hidden="true"
                        className={`almanac-bar kind-${bar.entry.kind}${bar.to > bar.from ? ' is-long' : ''}${bar.starts ? '' : ' is-from'}${bar.ends ? '' : ' is-to'}`}
                        style={{ gridColumn: `${bar.from + 1} / ${bar.to + 2}`, gridRow: bar.lane + 2 }}
                      >
                        {/* A soft hyphen, because the word is wider than a day. */}
                        {bar.entry.title.replace(/(supplemen)(tary)/i, '$1\u00AD$2')}
                      </span>
                    ))}
                  </div>
                ))}
              </div>

              <aside className="almanac-agenda" aria-label="Month and selected day schedule">
                <div className="almanac-agenda-head">
                  <h3>{selectedDay ? fullDate(selectedDay) : `${dow === null ? '' : `${DAY_NAMES[dow]}s in `}${monthLabel(activeMonth)}`}</h3>
                  <p className="small muted">
                    {selectedDayEntries.length === 0
                      ? selectedDay ? 'Nothing on the calendar on this date.' : 'No matching dates in this month.'
                      : selectedDay
                        ? `${selectedDayEntries.length} on this date`
                        : 'Pick a day to see only that day.'}
                  </p>
                  {nextMatch && (
                    <button type="button" className="btn btn-sm" onClick={() => { handleSelectMonth(nextMatch); setSelectedDay(null); }}>Go to {monthLabel(nextMatch)}</button>
                  )}
                  {activeMonth !== defaultMonth && (
                    <button type="button" className="btn btn-sm" onClick={() => handleSelectMonth(defaultMonth)}>Back to today</button>
                  )}
                  {selectedDay && activeMonthEntries.length > 0 && (
                    <button type="button" className="btn btn-sm" onClick={() => setSelectedDay(null)}>
                      Show the whole month ({activeMonthEntries.length})
                    </button>
                  )}
                </div>
                {selectedDayEntries.length > 0 && (
                  <ul className="cal-event-list">
                    {selectedDayEntries.map(entry => (
                      <EventRow key={`${entry.start}-${entry.kind}-${entry.title}`} entry={entry} today={today} />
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
                    setKinds([]);
                    setTermFilter('ALL');
                    setDow(null);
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
        <div className="almanac-export">{exportButton}</div>
      </section>
    </div>
  );
}
