'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/interactive';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';

import { CATEGORY_LABEL } from '@/lib/site/community';
type Category = keyof typeof CATEGORY_LABEL;

type Initial = { id: string; title: string; body: string; category: Category; tags: string[] };

/** Create a thread, or edit one you wrote (pass `initial`). */
export function DiscussionForm({ initial, startTags = [], onDone }: { initial?: Initial; startTags?: string[]; onDone?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'QUESTION');
  const [tags, setTags] = useState((initial?.tags ?? startTags).join(', '));
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const createIdempotencyKey = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const titleField = useEarlyTyping(title, setTitle);
  const bodyField = useEarlyTyping<HTMLTextAreaElement>(body, setBody);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    setError('');
    setFieldErrors({});
    const payload = { title, body, category, tags: tags.split(',').map(tag => tag.trim()).filter(Boolean) };
    const result = initial
      ? await request(`/api/community/discussions/${initial.id}`, { method: 'PATCH', body: payload })
      : await request<{ discussion: { id: string } }>('/api/community/discussions', {
          method: 'POST',
          body: payload,
          idempotencyKey: createIdempotencyKey.current ?? (createIdempotencyKey.current = crypto.randomUUID()),
        });
    sending.current = false;
    setSaving(false);
    if (!result.ok) {
      const fields = fieldErrorsFor(result);
      setFieldErrors(fields);
      // Said once: beside the field when it is about one, below the form when it is not.
      if (!Object.keys(fields).some(name => name === 'title' || name === 'body' || name === 'tags')) setError(messageFor(result));
      return;
    }
    if (initial) {
      toast.success('Thread updated');
      onDone?.();
      router.refresh();
    } else {
      createIdempotencyKey.current = null;
      const created = (result.data as { discussion: { id: string } }).discussion;
      toast.success('Posted');
      router.push(`/community/${created.id}`);
    }
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <fieldset className="stack stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label">Type</legend>
        <div className="row" style={{ gap: 8 }} role="radiogroup">
          {(Object.keys(CATEGORY_LABEL) as Category[]).map(value => (
            <label key={value} className={`chip ${category === value ? 'is-active' : ''}`} style={{ cursor: 'pointer' }}>
              <input type="radio" name="category" value={value} checked={category === value} onChange={() => { createIdempotencyKey.current = null; setCategory(value); }} className="sr-only" />
              {CATEGORY_LABEL[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>Title</span>
        <input ref={titleField} className="input" required minLength={8} maxLength={160} value={title} aria-invalid={Boolean(fieldErrors.title) || undefined} onChange={e => { createIdempotencyKey.current = null; setTitle(e.target.value); }} placeholder={category === 'QUESTION' ? 'How do I prepare for the DBMS T2?' : 'Give your thread a clear title'} />
        {fieldErrors.title && <span className="field-error" role="alert">{fieldErrors.title}</span>}
      </label>
      <label className="field">
        <span>Details</span>
        <textarea ref={bodyField} className="input" required rows={9} minLength={10} maxLength={10000} value={body} aria-invalid={Boolean(fieldErrors.body) || undefined} onChange={e => { createIdempotencyKey.current = null; setBody(e.target.value); }} placeholder="Add context, what you've tried, and links if helpful. Don't share personal information." />
        {fieldErrors.body && <span className="field-error" role="alert">{fieldErrors.body}</span>}
        <span className="field-help">{body.length.toLocaleString()} / 10,000 · plain text</span>
      </label>
      <label className="field">
        <span>Tags <span className="opt">(up to 5, comma separated)</span></span>
        <input className="input" maxLength={200} value={tags} aria-invalid={Boolean(fieldErrors.tags) || undefined} onChange={e => { createIdempotencyKey.current = null; setTags(e.target.value); }} placeholder="dbms, sem-4, t2" />
        {fieldErrors.tags && <span className="field-error" role="alert">{fieldErrors.tags}</span>}
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="row" style={{ gap: 8 }}>
        <Button variant="brand" type="submit" loading={saving} disabled={title.trim().length < 8 || body.trim().length < 10}>{initial ? 'Save changes' : 'Post'}</Button>
        {onDone && <Button variant="ghost" onClick={onDone}>Cancel</Button>}
      </div>
    </form>
  );
}
