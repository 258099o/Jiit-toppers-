import { ArrowUpRight, Github, Globe, Users } from 'lucide-react';
import { studentTools, type StudentToolTopic } from '@/lib/site/student-tools';

/** Credits and links to tools other JIIT students built. Not run by JIIT or by us. */
export function StudentTools({ topic, title = 'Made by other JIIT students' }: { topic?: StudentToolTopic; title?: string }) {
  const tools = studentTools(topic);
  if (!tools.length) return null;
  const headingId = `student-tools-${topic ?? 'all'}`;
  return (
    <section id={topic ? undefined : 'student-tools'} className="stack" aria-labelledby={headingId} style={{ scrollMarginTop: 90 }}>
      <div className="section-head">
        <div>
          <h2 id={headingId} style={{ display: "flex", alignItems: "center", gap: 10 }}><Users size={22} aria-hidden="true" style={{ flexShrink: 0 }} /> {title}</h2>
        </div>
        <p className="muted">Open-source projects by JIIT students, credited to their makers. They aren&apos;t run by JIIT or by us. Only enter your portal password on JIIT&apos;s own sign-in page.</p>
      </div>
      <div className="grid grid-auto">
        {tools.map(tool => (
          <a key={tool.href} className="card card-hover card-link feature-card" href={tool.href} target="_blank" rel="noopener noreferrer">
            <span className="badge">{tool.kind === 'Website' ? <Globe size={13} aria-hidden="true" /> : <Github size={13} aria-hidden="true" />} {tool.kind}</span>
            <h3>{tool.name}</h3>
            <p className="muted">{tool.what}</p>
            {tool.signIn && <p className="tiny muted" style={{ margin: 0 }}>Asks for your portal sign-in. Read its code first.</p>}
            <span className="link-arrow">By {tool.by} <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></span>
          </a>
        ))}
      </div>
    </section>
  );
}
