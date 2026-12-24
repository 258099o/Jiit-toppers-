import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import { PageHeader } from '@/components/ui/display';
import { CHANGELOG } from '@/lib/site/changelog';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/changelog',
    title: 'What’s New in JIIT Toppers',
    description: 'The latest features and fixes in JIIT Toppers, the free student-built app for JIIT Noida.',
  }),
};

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
    </div>
  );
}
