import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/display';
import { CHANGELOG } from '@/lib/site/changelog';
import { OWNER } from '@/lib/site/owner';

export const metadata: Metadata = { title: 'What’s new', description: 'Recent changes to JIIT Toppers.' };

export default function ChangelogPage() {
  return (
    <div className="container container-narrow stack stack-lg reading-page">
      <PageHeader title="What’s new" lead="Recent changes to JIIT Toppers." />
      <ol className="changelog">
        {CHANGELOG.map(entry => (
          <li key={`${entry.date}-${entry.title}`} className="stack stack-xs">
            <time dateTime={entry.date} className="small muted">{new Date(`${entry.date}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })}</time>
            <h2 className="h4" style={{ margin: 0 }}>{entry.title}</h2>
            <ul className="prose">{entry.items.map(item => <li key={item}>{item}</li>)}</ul>
          </li>
        ))}
      </ol>
      <p className="small muted">Every change is in the <a href={`${OWNER.repo}/commits`} target="_blank" rel="noopener noreferrer">repository history</a>.</p>
    </div>
  );
}
