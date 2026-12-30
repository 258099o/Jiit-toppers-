'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useSingleAction } from '@/components/use-single-action';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, formatDate } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { fieldErrorsFor, messageFor, request } from '@/lib/client/request';
import { CONTENT_KINDS, type AdminField, type ContentKind } from '@/lib/site/admin-fields';
import { FileText } from 'lucide-react';

export type ContentRow = Record<string, string | number | null> & { id: string; status: string; updatedAt: string };

const pad = (value: number) => String(value).padStart(2, '0');
/** ISO → value for <input type="datetime-local"> in the admin's own timezone. */
function toLocalInput(iso: string) {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toForm(fields: AdminField[], row: ContentRow | null, defaults: Record<string, string>) {
  const values: Record<string, string> = {};
  for (const field of fields) {
    const raw = row?.[field.name];
    if (raw === null || raw === undefined) values[field.name] = defaults[field.name] ?? '';
    else if (field.type === 'datetime') values[field.name] = toLocalInput(String(raw));
    else if (field.type === 'date') values[field.name] = String(raw).slice(0, 10);
    else values[field.name] = String(raw);
  }
  return values;
}

function toPayload(fields: AdminField[], values: Record<string, string>) {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const value = values[field.name]?.trim() ?? '';
    if (field.type === 'datetime') payload[field.name] = value ? new Date(value).toISOString() : null;
    else if (field.type === 'number') payload[field.name] = value ? Number(value) : null;
    else if (field.type === 'select') payload[field.name] = value || undefined;
    else payload[field.name] = value || (field.required ? '' : null);
  }
  return payload;
}

/** Create, edit and delete one kind of admin-published content. Every change is audited server-side. */
export function ContentManager({ kind, rows }: { kind: ContentKind; rows: ContentRow[] }) {
  const config = CONTENT_KINDS[kind];
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<{ id: string | null; values: Record<string, string> } | null>(null);
  const { busy, run } = useSingleAction();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const clear = () => { setError(''); setFieldErrors({}); };

  const save = async () => {
    if (!editing) return;
    clear();
    const body = toPayload(config.fields, editing.values);
    const result = editing.id
      ? await request(`/api/admin/content/${kind}/${editing.id}`, { method: 'PATCH', body })
      : await request(`/api/admin/content/${kind}`, { method: 'POST', body });
    if (!result.ok) {
      const fields = fieldErrorsFor(result);
      setFieldErrors(fields);
      // Beside its field when there is one, below the form when there is not.
      if (!config.fields.some(field => fields[field.name])) setError(messageFor(result));
      return;
    }
    toast.success(editing.id ? 'Saved' : `New ${config.singular} created`);
    setEditing(null);
    router.refresh();
  };

  const remove = async (row: ContentRow) => {
    const answer = await confirm({ title: `Delete this ${config.singular}?`, description: `“${row[config.titleField]}” will be permanently deleted. To hide it temporarily, set it to Draft or Archived instead.`, confirmLabel: 'Delete', tone: 'danger' });
    if (!answer.confirmed) return;
    const result = await request(`/api/admin/content/${kind}/${row.id}`, { method: 'DELETE' });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success('Deleted');
    router.refresh();
  };

  const set = (name: string, value: string) => setEditing(current => (current ? { ...current, values: { ...current.values, [name]: value } } : current));

  return (
    <div className="stack">
      <div className="row-between">
        <p className="small muted">{rows.length} {rows.length === 1 ? config.singular : config.label.toLowerCase()} (latest 100)</p>
        <Button variant="brand" onClick={() => { clear(); setEditing({ id: null, values: toForm(config.fields, null, config.defaults) }); }}><Plus size={15} aria-hidden="true" /> New {config.singular}</Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={FileText} title={`No ${config.label.toLowerCase()} yet`} description="Published items appear on the public pages immediately." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">Title</th><th scope="col">Status</th><th scope="col">Updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id}>
                  <th scope="row" style={{ maxWidth: 380 }}><span className="truncate" style={{ display: 'block' }}>{String(row[config.titleField] ?? '')}</span></th>
                  <td><span className={`badge ${row.status === 'PUBLISHED' ? 'badge-success' : row.status === 'DRAFT' ? 'badge-warning' : ''}`}>{row.status.toLowerCase()}</span></td>
                  <td className="small muted">{formatDate(row.updatedAt)}</td>
                  <td className="num">
                    <div className="row" style={{ gap: 2, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Edit ${row[config.titleField]}`} onClick={() => { clear(); setEditing({ id: row.id, values: toForm(config.fields, row, config.defaults) }); }}><Pencil size={15} /></button>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Delete ${row[config.titleField]}`} disabled={busy} onClick={() => void run(() => remove(row))}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${config.singular}` : `New ${config.singular}`}
        size="lg"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button variant="brand" type="submit" form={`content-${kind}`} loading={busy}>Save</Button></>}
      >
        {editing && (
          <form id={`content-${kind}`} className="form-grid two" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(save); }} noValidate>
            {config.fields.map(field => (
              <label key={field.name} className="field" style={field.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}>
                <span>{field.label}{!field.required && field.type !== 'select' && <span className="opt"> (optional)</span>}</span>
                {field.type === 'textarea' ? (
                  <textarea className="input" rows={5} aria-invalid={Boolean(fieldErrors[field.name]) || undefined} maxLength={field.max} value={editing.values[field.name]} onChange={e => set(field.name, e.target.value)} />
                ) : field.type === 'select' ? (
                  <select className="input" aria-invalid={Boolean(fieldErrors[field.name]) || undefined} value={editing.values[field.name]} onChange={e => set(field.name, e.target.value)}>{field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                ) : (
                  <input
                    className="input"
                    aria-invalid={Boolean(fieldErrors[field.name]) || undefined}
                    type={field.type === 'datetime' ? 'datetime-local' : field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : field.type === 'date' ? 'date' : 'text'}
                    maxLength={field.max}
                    min={field.type === 'number' ? 1 : undefined}
                    max={field.type === 'number' ? 12 : undefined}
                    value={editing.values[field.name]}
                    onChange={e => set(field.name, e.target.value)}
                    placeholder={field.type === 'url' ? 'https://' : undefined}
                  />
                )}
                {fieldErrors[field.name] && <span className="field-error" role="alert">{fieldErrors[field.name]}</span>}
                {field.help && <span className="field-help">{field.help}</span>}
              </label>
            ))}
            {error && <p className="field-error" role="alert" style={{ gridColumn: '1 / -1' }}>{error}</p>}
          </form>
        )}
      </Dialog>
    </div>
  );
}
