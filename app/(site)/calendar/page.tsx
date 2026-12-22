import type { Metadata } from 'next';
import { CalendarDays, ExternalLink, PartyPopper } from 'lucide-react';
import { PageHeader } from '@/components/ui/display';
import { dateRange, KIND, monthLabel, weekday } from '@/lib/calendar/format';
import { festivalOn, istYmd, nextFestival } from '@/lib/calendar/festivals.mjs';
import { calendarEntries, daysBetween, entriesOn, JIIT_CALENDAR_SOURCE, type CalendarEntry } from '@/lib/calendar/jiit-calendar.mjs';

export const metadata: Metadata = {
  title: 'Academic calendar',
  description: 'JIIT Noida academic calendar 2026-27: classes, tests, end-semester exams, breaks, results and holidays.',
};
export const dynamic = 'force-dynamic';

function Entry({ entry, today }: { entry: CalendarEntry; today: string }) {
  const past = (entry.end ?? entry.start) < today;
  const now = entry.start <= today && (entry.end ?? entry.start) >= today;
  const kind = KIND[entry.kind];
  return (
    <li className={`list-item cal-item${past ? ' is-past' : ''}${now ? ' is-now' : ''}`}>
      <span className="cal-date">
        <strong>{dateRange(entry)}</strong>
        <span className="tiny muted">{weekday(entry.start)}</span>
      </span>
      <span className="list-item-body">
        <span className="list-item-title">{entry.title}</span>
        {now && <span className="list-item-meta">Happening now</span>}
      </span>
      <span className={`badge ${kind.badge}`}>{kind.label}</span>
    </li>
  );
}

export default function CalendarPage() {
  const today = istYmd();
  const entries = calendarEntries();
  const onNow = entriesOn(today);
  const next = entries.filter(e => e.start > today).slice(0, 4);
  const festival = festivalOn(today);
  const upcomingFestival = nextFestival(today);
  const months = new Map<string, CalendarEntry[]>();
  for (const e of entries) {
    const key = e.start.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), e]);
  }
  const thisMonth = today.slice(0, 7);

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Academic calendar"
        title="JIIT calendar 2026-27"
        lead="Classes, tests, end-semester exams, breaks, results and holidays for JIIT Noida, from the institute's published academic calendar."
      />

      <div className="grid grid-2 cal-top">
        <section className="card stack" aria-labelledby="cal-now">
          <h2 id="cal-now" className="h4 row"><CalendarDays size={18} aria-hidden="true" /> Right now</h2>
          {onNow.length ? (
            <ul className="list">{onNow.map(e => <Entry key={`${e.start}-${e.title}`} entry={e} today={today} />)}</ul>
          ) : (
            <p className="small muted">Nothing on the calendar today: a regular teaching day, or a weekend.</p>
          )}
          {(festival || upcomingFestival) && (
            <p className="small row"><PartyPopper size={16} aria-hidden="true" />
              {festival ? `${festival.greeting}! The fort is decorated for ${festival.name}.` : `Next festival: ${upcomingFestival!.festival.name}, ${dateRange({ start: upcomingFestival!.date })}.`}
            </p>
          )}
        </section>
        <section className="card stack" aria-labelledby="cal-next">
          <h2 id="cal-next" className="h4">Coming up</h2>
          <ul className="list">
            {next.map(e => {
              const days = daysBetween(today, e.start);
              return (
                <li key={`${e.start}-${e.title}`} className="list-item">
                  <span className={`countdown-chip${days <= 7 ? ' is-urgent' : ''}`} aria-label={`in ${days} days`}>
                    <strong>{days}</strong><span className="tiny">{days === 1 ? 'day' : 'days'}</span>
                  </span>
                  <span className="list-item-body">
                    <span className="list-item-title">{e.title}</span>
                    <span className="list-item-meta">{dateRange(e)} · {KIND[e.kind].label}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <nav className="chip-group cal-months" aria-label="Months">
        {[...months.keys()].map(m => (
          <a key={m} className={`chip${m === thisMonth ? ' is-active' : ''}`} href={`#m-${m}`} aria-current={m === thisMonth ? 'date' : undefined}>
            {monthLabel(m).replace(/ \d{4}$/, '')}
          </a>
        ))}
      </nav>

      <div className="grid grid-auto cal-grid">
        {[...months.entries()].map(([m, list]) => (
          <section key={m} id={`m-${m}`} className={`card stack cal-month${m < thisMonth ? ' is-past' : ''}`} aria-labelledby={`m-${m}-title`}>
            <h2 id={`m-${m}-title`} className="h5">{monthLabel(m)}</h2>
            <ul className="list">{list.map(e => <Entry key={`${e.start}-${e.title}`} entry={e} today={today} />)}</ul>
          </section>
        ))}
      </div>

      <p className="small muted">
        Source:{' '}
        <a href={JIIT_CALENDAR_SOURCE.url} target="_blank" rel="noreferrer">
          {JIIT_CALENDAR_SOURCE.label} (PDF) <ExternalLink size={12} aria-hidden="true" />
        </a>
        , last checked {dateRange({ start: JIIT_CALENDAR_SOURCE.checked })} {JIIT_CALENDAR_SOURCE.checked.slice(0, 4)}. Dates can change; notices from the institute always win.
      </p>
    </div>
  );
}
