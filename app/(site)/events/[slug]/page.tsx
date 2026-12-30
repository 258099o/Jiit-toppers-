import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarPlus, ExternalLink } from 'lucide-react';
import { EventScene, TryLook } from '@/components/events/event-scene';
import { countdown, eventDate } from '@/components/events/event-text';
import { campusAround, eventBySlug, eventIcs, eventsByDate, lastDate, nextDate } from '@/lib/calendar/events.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { dateRange, KIND } from '@/lib/calendar/format';
import { pageMetadata } from '@/lib/site/seo';
import '@/components/events/events.css';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

/** Looks made of light are shown on a dark banner in both themes. */
const NIGHT = new Set(['diwali', 'lights', 'eid', 'newyear', 'bonfire', 'diyas', 'gurpurab']);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const event = eventBySlug(slug);
  if (!event) return { title: 'Event not found' };
  const date = nextDate(event, istYmd());
  return pageMetadata({
    path: `/events/${slug}`,
    title: date ? `${event.name} ${date.from.slice(0, 4)}` : event.name,
    description: `${date ? `${event.name} is on ${eventDate(date)}. ` : ''}${event.about}`,
  });
}

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params;
  const event = eventBySlug(slug);
  if (!event) notFound();

  const today = istYmd();
  const date = nextDate(event, today);
  const last = lastDate(event, today);
  const near = date ? campusAround(date).filter(entry => entry.title !== event.name) : [];
  const upcoming = eventsByDate(today).filter(row => row.date);
  const at = upcoming.findIndex(row => row.event.slug === slug);
  const before = at > 0 ? upcoming[at - 1].event : null;
  const after = at >= 0 ? upcoming[at + 1]?.event : upcoming[0]?.event;
  const isToday = date !== null && date.from <= today;
  const night = event.look === null || NIGHT.has(event.look);

  return (
    <div className="container stack stack-lg event-look" data-look={event.look ?? 'quiet'}>
      <Link href="/events" className="btn btn-sm" style={{ justifySelf: 'start', alignSelf: 'start' }}><ArrowLeft size={14} aria-hidden="true" /> All fests and festivals</Link>

      <header className="event-hero" data-night={night || undefined}>
        {event.look && <EventScene look={event.look} night={night} />}
        <div className="event-hero-text">
          <h1><span className="event-gilt">{event.name}</span></h1>
          {date ? (
            <>
              <p className="event-count">{isToday && event.greeting ? `${event.greeting}!` : countdown(date, today)}</p>
              <p><time dateTime={date.from}>{eventDate(date)}</time></p>
            </>
          ) : <p className="event-count">Next date not announced yet</p>}
          <div className="event-hero-actions">
            {date && (
              <a className="btn btn-primary" download={`${event.slug}.ics`} href={`data:text/calendar;charset=utf-8,${encodeURIComponent(eventIcs(event, date))}`}>
                <CalendarPlus size={15} aria-hidden="true" /> Add to calendar
              </a>
            )}
            {event.previewKey && <TryLook festivalKey={event.previewKey} />}
          </div>
        </div>
      </header>

      <div className="event-body">
        <section className="card stack" aria-labelledby="event-about">
          <h2 id="event-about" className="h4">About {event.name}</h2>
          <p>{event.about}</p>
          <h3 className="h5">{event.kind === 'campus' ? 'What to expect' : 'How it is marked'}</h3>
          <ul className="event-marks">{event.marks.map(mark => <li key={mark}>{mark}</li>)}</ul>
        </section>

        <div className="stack">
          <section className="card stack stack-sm" aria-labelledby="event-dates">
            <h2 id="event-dates" className="h5">Dates</h2>
            {event.annual && <p className="small">The same day every year.</p>}
            {date && !event.annual && <p className="small">Next: <strong>{eventDate(date)}</strong></p>}
            {!date && <p className="small">Nobody has published the next date yet. It will appear here once it is official.</p>}
            {last && <p className="small muted">Last held: {eventDate(last)}</p>}
            {event.note && <p className="small muted">{event.note}</p>}
            {event.links.length > 0 && (
              <ul className="list">
                {event.links.map(link => (
                  <li key={link.url} className="small">
                    <a className="event-source" href={link.url} target="_blank" rel="noreferrer">{link.label} <ExternalLink size={12} aria-hidden="true" /></a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {near.length > 0 && (
            <section className="card stack stack-sm" aria-labelledby="event-near">
              <h2 id="event-near" className="h5">On the JIIT calendar around then</h2>
              <ul className="list">
                {near.map(entry => (
                  <li key={`${entry.start}-${entry.title}`} className="list-item">
                    <span className="list-item-body">
                      <span className="list-item-title">{entry.title}</span>
                      <span className="list-item-meta">{dateRange(entry)}</span>
                    </span>
                    <span className={`badge ${KIND[entry.kind].badge}`}>{KIND[entry.kind].label}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <nav className="event-next" aria-label="More events">
        {before && <Link href={`/events/${before.slug}`} className="btn btn-ghost"><ArrowLeft size={15} aria-hidden="true" /> {before.name}</Link>}
        {after && <Link href={`/events/${after.slug}`} className="btn btn-ghost">{after.name} <ArrowRight size={15} aria-hidden="true" /></Link>}
      </nav>
    </div>
  );
}
