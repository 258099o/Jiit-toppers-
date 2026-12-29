import './contact.css';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import Link from 'next/link';
import { Bug, Lightbulb, MessageCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/display';
import { OwnerAvatar } from '@/components/shell/owner-avatar';
import { OwnerIcon } from '@/components/shell/owner-icon';
import { OWNER, OWNER_LINKS, PROJECT_LINKS, TEAM } from '@/lib/site/owner';
import { CopyEmail } from './copy-email';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/contact',
    title: 'Contact JIIT Toppers',
    description: 'Contact Kaustubh Dua, who builds JIIT Toppers, and meet the team. Follow JIIT Toppers on GitHub, Instagram and LinkedIn.',
  }),
};

const subject = (text: string) => `mailto:${OWNER.email}?subject=${encodeURIComponent(text)}`;

export default function ContactPage() {
  return (
    <div className="container container-narrow stack stack-lg reading-page">
      <PageHeader title="Contact" lead="Found a bug, want a feature, or want to help build JIIT Toppers? Write to me." />

      <section className="card contact-card" aria-labelledby="owner-name">
        <div className="contact-id">
          <OwnerAvatar size={88} label={`Illustrated portrait of ${OWNER.name}`} />
          <div>
            <h2 id="owner-name" className="h3" style={{ margin: 0 }}>{OWNER.name}</h2>
            <p className="small muted" style={{ margin: 0 }}>{OWNER.role}. Builds and runs JIIT Toppers.</p>
          </div>
        </div>
        <ul className="contact-links">
          {OWNER_LINKS.map(link => (
            <li key={link.key}>
              <a href={link.href} {...(link.key === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className="contact-link">
                <span className="icon-tile"><OwnerIcon name={link.key} size={18} /></span>
                <span className="stack stack-xs">
                  <strong>{link.label}</strong>
                  <span className="small muted">{link.value}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <div className="row" style={{ gap: 8 }}>
          <a href={`mailto:${OWNER.email}`} className="btn btn-brand btn-sm"><OwnerIcon name="email" size={14} /> Write an email</a>
          <CopyEmail email={OWNER.email} />
        </div>
      </section>

      <section aria-labelledby="team-title" className="stack stack-sm">
        <h2 id="team-title" className="h3">The team</h2>
        <ul className="contact-links">
          {TEAM.map(person => (
            <li key={person.name}>
              <a href={person.href} target="_blank" rel="noopener noreferrer" className="contact-link" aria-label={`${person.name}, ${person.role}, on ${person.label}`}>
                <span className="icon-tile"><OwnerIcon name={person.icon} size={18} /></span>
                <span className="stack stack-xs">
                  <strong>{person.name}</strong>
                  <span className="small muted">{person.role}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="follow-title" className="stack stack-sm">
        <h2 id="follow-title" className="h3">Follow JIIT Toppers</h2>
        <ul className="contact-links">
          {PROJECT_LINKS.map(link => (
            <li key={link.key}>
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="contact-link">
                <span className="icon-tile"><OwnerIcon name={link.key} size={18} /></span>
                <span className="stack stack-xs">
                  <strong>{link.label}</strong>
                  <span className="small muted">{link.value}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="quick-title" className="stack stack-sm">
        <h2 id="quick-title" className="h3">Quick notes</h2>
        <div className="grid grid-3">
          <a className="card contact-quick" href={subject('JIIT Toppers: bug report')}>
            <Bug size={18} aria-hidden="true" /><strong>Report a bug</strong><span className="small muted">Say which page and what you expected.</span>
          </a>
          <a className="card contact-quick" href={subject('JIIT Toppers: feature idea')}>
            <Lightbulb size={18} aria-hidden="true" /><strong>Suggest a feature</strong><span className="small muted">What would make your day easier?</span>
          </a>
          <a className="card contact-quick" href={subject('JIIT Toppers: wrong information')}>
            <MessageCircle size={18} aria-hidden="true" /><strong>Report wrong information</strong><span className="small muted">A date, room, menu or note that is out of date.</span>
          </a>
        </div>
      </section>

      <p className="small muted">
        For a wrong date, menu or note on the site, the fastest fix is the report button next to it. Official matters go to JIIT, not here:{' '}
        <a href="https://www.jiit.ac.in/" target="_blank" rel="noopener noreferrer">jiit.ac.in</a>. Questions about your data: <Link href="/settings#data">Data &amp; privacy</Link>.
      </p>
    </div>
  );
}
