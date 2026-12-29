'use client';

import { useRouter } from 'next/navigation';
import { failureText } from '@/lib/client/api-errors.mjs';
import { useState } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button, Switch } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';

export type WidgetMeta = { id: string; label: string; description: string };

/** Lets a student choose which dashboard widgets appear and in what order. Saved to their account. */
export function CustomizeDashboard({ widgets, active }: { widgets: WidgetMeta[]; active: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [order, setOrder] = useState<string[]>(() => [...active, ...widgets.map(w => w.id).filter(id => !active.includes(id))]);
  const [enabled, setEnabled] = useState<Set<string>>(() => new Set(active));

  const move = (index: number, delta: number) => {
    setOrder(current => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const dashboardWidgets = order.filter(id => enabled.has(id));
      const response = await fetch('/api/settings/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dashboardWidgets }),
      });
      if (!response.ok) { toast.error(await failureText(response, 'Could not save your layout. Please try again.')); return; }
      toast.success('Dashboard updated');
      setOpen(false);
      router.refresh();
    } catch {
      toast.error('Could not save your layout. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const byId = new Map(widgets.map(widget => [widget.id, widget]));

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><SlidersHorizontal size={16} aria-hidden="true" /> Customize</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Customize your dashboard"
        description="Show the widgets you use and put them in your preferred order."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="brand" loading={saving} onClick={save} disabled={enabled.size === 0}>Save layout</Button>
          </>
        }
      >
        <ul className="list">
          {order.map((id, index) => {
            const widget = byId.get(id);
            if (!widget) return null;
            return (
              <li key={id} className="list-item">
                <div className="list-item-body">
                  <div className="list-item-title">{widget.label}</div>
                  <div className="list-item-meta">{widget.description}</div>
                </div>
                <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${widget.label} up`}><ArrowUp size={15} /></button>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => move(index, 1)} disabled={index === order.length - 1} aria-label={`Move ${widget.label} down`}><ArrowDown size={15} /></button>
                  <Switch
                    checked={enabled.has(id)}
                    label={`Show ${widget.label}`}
                    onChange={value => setEnabled(current => {
                      const next = new Set(current);
                      if (value) next.add(id); else next.delete(id);
                      return next;
                    })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </Dialog>
    </>
  );
}
