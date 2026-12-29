import Link from 'next/link';
import { PageHeader } from '@/components/ui/display';
import { countdown, eventDate } from '@/components/events/event-text';
import { eventsByDate, type EventDate, type EventPage } from '@/lib/calendar/events.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { pageMetadata } from '@/lib/site/seo';
import '@/components/events/events.css';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/events',
  title: 'JIIT Fests and Festivals 2027',
  description: 'Every JIIT Noida fest and Indian festival in one place: Impressions, Converge, Cyber Srishti, Lohri, Holi, Eid, Diwali and more, with checked dates and countdowns.',
});

function EventCard({ event, date, today }: { event: EventPage; date: EventDate | null; today: string }) {
  return (
    <Link href={`/events/${event.slug}`} className="card card-hover card-link event-look event-card" data-look={event.look ?? 'quiet'}>
      <div className="stack stack-sm">
        <h3 className="h5">{event.name}</h3>
        <p className="small muted">{date ? eventDate(date) : 'Next date not announced yet'}</p>
        {date && <p className="small strong">{countdown(date, today)}</p>}
      </div>
    </Link>
  );
}

export default function EventsPage() {
  const today = istYmd();
  const rows = eventsByDate(today);
  const sections = [
    { id: 'campus-fests', title: 'At JIIT', rows: rows.filter(r => r.event.kind === 'campus') },
    { id: 'festivals', title: 'Festivals and national days', rows: rows.filter(r => r.event.kind === 'festival') },
  ];
  return (
    <div className="container stack stack-lg">
      <PageHeader title="Fests & festivals" lead="A page for every campus fest, festival and national day, soonest first." />
      {sections.map(section => (
        <section key={section.id} className="stack" aria-labelledby={section.id}>
          <h2 id={section.id} className="h4 section-plaque">{section.title}</h2>
          <div className="grid-auto">
            {section.rows.map(({ event, date }) => <EventCard key={event.slug} event={event} date={date} today={today} />)}
          </div>
        </section>
      ))}
      <p className="small muted">
        Dates come from the <Link href="/calendar">JIIT academic calendar</Link>, JIIT&apos;s own posts and the Government of India holiday list. Festivals that follow the moon can move by a day.
      </p>
    </div>
  );
}
