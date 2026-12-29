'use client';

import { useEffect, useRef, useState } from 'react';
import { UserSearch } from 'lucide-react';
import { useConfirm } from '@/components/ui/confirm';
import { EmptyState } from '@/components/ui/display';
import { SearchInput } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { ROLES, ROLE_INFO, type Role } from '@/lib/auth/roles.mjs';
import { messageFor, request } from '@/lib/client/request';
import type { PersonRow } from '@/lib/server/people';

/** Finds an account and sets its role. Starts with everyone who already has one. */
export function PeopleManager({ initial, selfId }: { initial: PersonRow[]; selfId: string }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState(initial);
  const [state, setState] = useState<'ready' | 'searching' | 'failed'>('ready');
  const [saving, setSaving] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const turn = ++latest.current;
    if (!query.trim()) return;
    const timer = window.setTimeout(async () => {
      setState('searching');
      const result = await request<{ people: PersonRow[] }>(`/api/admin/people?q=${encodeURIComponent(query.trim())}`);
      if (turn !== latest.current) return;
      setState(result.ok ? 'ready' : 'failed');
      if (result.ok) setPeople(result.data.people);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const change = async (person: PersonRow, role: Role) => {
    const who = person.name ?? person.email;
    const answer = await confirm({
      title: `Make ${who} ${role === 'ADMIN' ? 'an' : 'a'} ${ROLE_INFO[role].label.toLowerCase()}?`,
      description: `${ROLE_INFO[role].can}. They are told about the change, and it is logged.`,
      confirmLabel: 'Change role',
      tone: role === 'ADMIN' ? 'danger' : undefined,
    });
    if (!answer.confirmed) return;
    setSaving(person.id);
    const result = await request(`/api/admin/people/${person.id}`, { method: 'PATCH', body: { role } });
    setSaving(null);
    if (!result.ok) { toast.error(messageFor(result)); return; }
    setPeople(list => list.map(entry => (entry.id === person.id ? { ...entry, role } : entry)));
    toast.success(`${who} is now ${role === 'ADMIN' ? 'an' : 'a'} ${ROLE_INFO[role].label.toLowerCase()}`);
  };

  return (
    <div className="stack">
      <SearchInput value={query} onChange={value => { setQuery(value); if (!value.trim()) { setPeople(initial); setState('ready'); } }} label="Find a person" placeholder="Name or email" />
      <p className="small muted on-sky" role="status">
        {state === 'searching' ? 'Searching…' : state === 'failed' ? 'Could not search. Try again in a moment.' : query.trim() ? `${people.length}${people.length === 30 ? '+' : ''} found` : 'Everyone with a role. Search to find a student.'}
      </p>
      {people.length === 0 ? <EmptyState icon={UserSearch} title="Nobody found" description="They need to have signed in once before you can give them a role." /> : (
        <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {people.map(person => (
            <li key={person.id} className="card row" style={{ justifyContent: 'space-between', gap: 12 }}>
              <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                <strong className="truncate">{person.name ?? 'No name yet'}</strong>
                <span className="small muted truncate">{person.email}</span>
                <span className="tiny muted">{person.shared} {person.shared === 1 ? 'file' : 'files'} shared</span>
              </div>
              {person.id === selfId ? <span className="small muted">You, {ROLE_INFO[person.role].label.toLowerCase()}</span> : (
                <label className="field" style={{ minWidth: 150 }}>
                  <span className="sr-only">Role of {person.name ?? person.email}</span>
                  <select className="input" value={person.role} disabled={saving === person.id} onChange={event => void change(person, event.target.value as Role)}>
                    {ROLES.map(role => <option key={role} value={role}>{ROLE_INFO[role].label}</option>)}
                  </select>
                </label>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
