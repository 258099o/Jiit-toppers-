import { ArrowUpRight, ShieldCheck } from 'lucide-react';

export type OfficialSection = 'academics' | 'exams' | 'placements' | 'campus';

type OfficialLink = { title: string; description: string; href: string };

/** Official JIIT pages only. Never mirrored: every item links out to jiit.ac.in. */
export const officialLinks: Record<OfficialSection, OfficialLink[]> = {
  academics: [
    { title: 'Academic calendars', description: 'Published academic calendars for the current and previous sessions.', href: 'https://www.jiit.ac.in/academics/academic-calendars' },
    { title: 'Academic system and ordinances', description: 'Official programme structure, academic rules and curriculum entry points.', href: 'https://www.jiit.ac.in/academics/academic-system-ordinances' },
    { title: 'Electronics and Computer Engineering curriculum', description: 'Official programme page and curriculum details for ECM students; verify the admission-year version.', href: 'https://www.jiit.ac.in/prospective-student/ug-programmes/b-tech/b-tech-in-electronics-and-computer-engineering' },
  ],
  exams: [
    { title: 'Academic calendars', description: 'Use the published calendar as the source of truth for academic dates.', href: 'https://www.jiit.ac.in/academics/academic-calendars' },
    { title: 'Latest announcements', description: 'Official examination notices, schedules, forms and student instructions.', href: 'https://www.jiit.ac.in/latest-announcements' },
  ],
  placements: [
    { title: 'Student placement information', description: 'Official placement highlights and training-and-placement information. Figures are batch-specific and may be updated.', href: 'https://www.jiit.ac.in/existing-student/training-and-placement/students-placement' },
  ],
  campus: [
    { title: 'Campus facilities FAQ', description: 'Official answers about facilities, transport, hostels and campus access.', href: 'https://www.jiit.ac.in/faq?type=Campus+Facilities' },
    { title: 'Campus contact details', description: 'Official addresses and contact channels for Sector 62 and Sector 128.', href: 'https://www.jiit.ac.in/contact-us' },
    { title: 'Latest announcements', description: 'Official notices published by the institute.', href: 'https://www.jiit.ac.in/latest-announcements' },
  ],
};

export function OfficialJiitLinks({ section, title = 'Verify details at the source' }: { section: OfficialSection; title?: string }) {
  const items = officialLinks[section];
  if (!items.length) return null;
  const headingId = `official-links-${section}`;

  return (
    <section className="stack" aria-labelledby={headingId}>
      <div className="section-head">
        <div>
          <span className="eyebrow">Primary sources · JIIT</span>
          <h2 id={headingId}>{title}</h2>
        </div>
        <p className="muted">These open official JIIT pages. Content can change, so check the page and its publication date before relying on a detail.</p>
      </div>
      <div className="grid grid-auto">
        {items.map(item => (
          <a className="card card-hover card-link feature-card" key={`${section}-${item.href}`} href={item.href} target="_blank" rel="noopener noreferrer">
            <span className="badge trust-official"><ShieldCheck size={14} aria-hidden="true" /> Official JIIT source</span>
            <h3>{item.title}</h3>
            <p className="muted">{item.description}</p>
            <span className="link-arrow">Open official page <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></span>
          </a>
        ))}
      </div>
    </section>
  );
}
