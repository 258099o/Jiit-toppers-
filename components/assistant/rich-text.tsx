import { Fragment, type ReactNode } from 'react';

/**
 * Renders the small Markdown subset Topper writes (paragraphs, lists, headings,
 * **bold**, *italic*, `code` and fenced code blocks) as React elements. No HTML
 * from the reply is ever injected, so a reply cannot add scripts or links.
 */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const parts = text.replace(/\r\n/g, '\n').split(/```/);
  parts.forEach((part, index) => {
    if (index % 2 === 1) {
      const newline = part.indexOf('\n');
      const lang = newline > -1 ? part.slice(0, newline).trim() : '';
      const code = newline > -1 ? part.slice(newline + 1) : part;
      blocks.push(<pre key={`c${index}`} className="topper-code" data-lang={lang || undefined}><code>{code.replace(/\n$/, '')}</code></pre>);
      return;
    }
    part.split(/\n{2,}/).forEach((chunk, j) => {
      const lines = chunk.split('\n').filter(line => line.trim());
      if (!lines.length) return;
      const key = `b${index}-${j}`;
      if (lines.every(line => /^\s*[-*•]\s+/.test(line))) {
        blocks.push(<ul key={key}>{lines.map((line, k) => <li key={k}>{inline(line.replace(/^\s*[-*•]\s+/, ''))}</li>)}</ul>);
      } else if (lines.every(line => /^\s*\d+[.)]\s+/.test(line))) {
        blocks.push(<ol key={key}>{lines.map((line, k) => <li key={k}>{inline(line.replace(/^\s*\d+[.)]\s+/, ''))}</li>)}</ol>);
      } else {
        blocks.push(
          <p key={key}>
            {lines.map((line, k) => {
              const heading = /^#{1,6}\s+(.*)$/.exec(line);
              return <Fragment key={k}>{k > 0 && <br />}{heading ? <strong>{inline(heading[1])}</strong> : inline(line)}</Fragment>;
            })}
          </p>,
        );
      }
    });
  });
  return <div className="topper-rich">{blocks}</div>;
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith('`')) out.push(<code key={match.index}>{token.slice(1, -1)}</code>);
    else if (token.startsWith('**')) out.push(<strong key={match.index}>{token.slice(2, -2)}</strong>);
    else out.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    last = match.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** The same reply as plain text, for reading aloud. */
export function speakable(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, ' (code shown on screen) ')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
