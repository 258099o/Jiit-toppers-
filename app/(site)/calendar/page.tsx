import Link from 'next/link';
import { CalendarClock, Clock, ExternalLink, Sparkles } from 'lucide-react';
import { CalendarExplorer } from '@/components/calendar/calendar-explorer';
import { LongWeekends } from '@/components/calendar/long-weekends';
import { PageHeader } from '@/components/ui/display';
import { countdown, eventDate } from '@/components/events/event-text';
import { calendarWithFests, eventForFestival, upcomingEvent } from '@/lib/calendar/events.mjs';
import { festivalOn, istYmd, nextFestival } from '@/lib/calendar/festivals.mjs';
import { dateRange, fullDate, KIND, TERM_LABEL } from '@/lib/calendar/format';
import {
  calendarEntries,
  daysBetween,
  entriesOn,
  JIIT_CALENDAR_SOURCE,
  upcomingEntries,
} from '@/lib/calendar/jiit-calendar.mjs';
import { pageMetadata } from '@/lib/site/seo';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/calendar',
  title: 'Academic Calendar 2026–27',
  description:
    'JIIT Noida academic calendar 2026–27: exam windows, holidays, long weekends, registration deadlines and instant .ics calendar export.',
});

export default function AcademicCalendarPage() {
  const today = istYmd();
  const entries = calendarEntries();
  const nowList = entriesOn(today);
  const nextList = upcomingEntries(today, 6).filter(
    e => !nowList.some(n => n.start === e.start && n.title === e.title),
  );
  const activeFest = festivalOn(today);
  const nextFest = nextFestival(today);
  const next = upcomingEvent(today);
  const nextFestPage = nextFest ? eventForFestival(nextFest.festival.key) : null;

  return (
    <div className="container stack stack-lg">
      <PageHeader
        eyebrow="Academic Year 2026–27"
        title="Academic Calendar"
        lead="Every JIIT Noida exam window, holiday, deadline, fest and festival in one clean view."
      />

      <CalendarExplorer
        today={today}
        entries={entries}
        everything={calendarWithFests()}
        source={JIIT_CALENDAR_SOURCE}
        festival={activeFest ? { name: activeFest.name, wish: activeFest.greeting } : null}
        nextFest={next?.date ? { name: next.event.name, href: `/events/${next.event.slug}`, when: countdown(next.date, today), date: eventDate(next.date) } : null}
      />

      {/* Highlights: Right now / Coming up + Long weekends */}
      <div className="cal-bottom-grid">
        <section id="cal-now" className="card stack" aria-labelledby="cal-now-title">
          <div className="cal-card-head">
            <h2 id="cal-now-title" className="h4 row" style={{ margin: 0 }}>
              <CalendarClock size={18} aria-hidden="true" /> Right now &amp; coming up
            </h2>
            <span className="tiny muted">{fullDate(today)}</span>
          </div>

          {nowList.length > 0 && (
            <div className="cal-now-box stack stack-sm">
              <span className="cal-subhead">Happening today</span>
              <ul className="cal-event-list">
                {nowList.map(entry => {
                  const end = entry.end ?? entry.start;
                  const totalDays = Math.max(1, daysBetween(entry.start, end) + 1);
                  const elapsed = Math.min(totalDays, Math.max(1, daysBetween(entry.start, today) + 1));
                  const pct = Math.round((elapsed / totalDays) * 100);
                  return (
                    <li key={`now-${entry.start}-${entry.title}`} className={`cal-event cal-kind-${entry.kind} is-now`}>
                      <div className="cal-date-pill">
                        <strong>{dateRange(entry)}</strong>
                        <span className="tiny muted">
                          {totalDays > 1 ? `Day ${elapsed} of ${totalDays}` : 'Today'}
                        </span>
                      </div>
                      <div className="cal-event-body">
                        <div className="cal-event-head">
                          <span className="cal-event-title">{entry.title}</span>
                          <span className="cal-live-dot">Ongoing</span>
                        </div>
                        <div className="cal-event-meta">
                          <span className={`badge ${KIND[entry.kind].badge}`}>{KIND[entry.kind].label}</span>
                          <span className="cal-term-tag">{TERM_LABEL[entry.term]}</span>
                        </div>
                        {totalDays > 1 && (
                          <div className="cal-progress" aria-hidden="true">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="stack stack-sm">
            <span className="cal-subhead">Next milestones</span>
            {nextList.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>No remaining entries on this year&apos;s official calendar.</p>
            ) : (
              <ul className="list">
                {nextList.slice(0, 5).map(entry => {
                  const days = Math.max(0, daysBetween(today, entry.start));
                  const urgent = days <= 10;
                  return (
                    <li key={`next-${entry.start}-${entry.kind}-${entry.title}`} className="list-item cal-upcoming-row">
                      <span className={`countdown-chip${urgent ? ' is-urgent' : ''}`} aria-label={days === 0 ? 'Today' : `In ${days} days`}>
                        <strong>{days === 0 ? 'Now' : `${days}d`}</strong>
                      </span>
                      <span className="list-item-body">
                        <span className="list-item-title">{entry.title}</span>
                        <span className="list-item-meta">{dateRange(entry)} · {TERM_LABEL[entry.term]}</span>
                      </span>
                      <span className={`badge ${KIND[entry.kind].badge}`}>{KIND[entry.kind].label}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {nextFest && (
            <div className="cal-fest-note">
              <Sparkles size={15} aria-hidden="true" />
              <span>
                Next campus celebration: <strong>{nextFestPage ? <Link href={`/events/${nextFestPage.slug}`}>{nextFest.festival.name}</Link> : nextFest.festival.name}</strong> on {fullDate(nextFest.date)} (in{' '}
                {daysBetween(today, nextFest.date)} days). <Link href="/events">All fests and festivals</Link>
              </span>
            </div>
          )}
        </section>

        <LongWeekends today={today} />
      </div>

      {/* Official source strip */}
      <footer className="card card-tight card-muted cal-source-foot">
        <div className="cal-source-info">
          <Clock size={16} aria-hidden="true" />
          <span className="small">
            Transcribed from <strong>{JIIT_CALENDAR_SOURCE.label}</strong> (last verified {fullDate(JIIT_CALENDAR_SOURCE.checked)}).
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a href={JIIT_CALENDAR_SOURCE.page} target="_blank" rel="noreferrer" className="btn btn-sm">
            JIIT Calendar Page
            <ExternalLink size={13} aria-hidden="true" />
          </a>
          <a href={JIIT_CALENDAR_SOURCE.url} target="_blank" rel="noreferrer" className="btn btn-sm">
            Download PDF
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
