'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, ExternalLink, GraduationCap, Mail, MapPin, Pencil, Phone, Share2, X } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { request, messageFor } from '@/lib/client/request';
import { teacherAt, type Campus, type Teacher } from '@/lib/rooms/free-rooms.mjs';
import { shortDesignation, type OfficialFaculty } from '@/lib/rooms/jiit-faculty.mjs';
import { format12 } from '@/components/timetable/use-timetable';

const DAYS_LIST = [
  { day: 1, name: 'Monday' },
  { day: 2, name: 'Tuesday' },
  { day: 3, name: 'Wednesday' },
  { day: 4, name: 'Thursday' },
  { day: 5, name: 'Friday' },
  { day: 6, name: 'Saturday' },
] as const;

const clock = (minutes: number) =>
  format12(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);

function initialsOf(name: string) {
  const clean = name.replace(/^(?:dr|prof|mr|ms|mrs)\.?\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase() || 'JT';
}

export type FacultyProfileModalProps = {
  open: boolean;
  onClose: () => void;
  campus: Campus;
  name: string;
  profile: OfficialFaculty | null;
  teacher: Teacher | null;
  cabin: string | null;
  cabinBy: string | null;
  day: number;
  minute: number;
};

export function FacultyProfileModal({
  open,
  onClose,
  campus,
  name,
  profile,
  teacher,
  cabin,
  cabinBy,
  day,
  minute,
}: FacultyProfileModalProps) {
  const toast = useToast();
  const [imgFailed, setImgFailed] = useState(false);
  const [cabinOpen, setCabinOpen] = useState(false);
  const [cabinInput, setCabinInput] = useState('');
  const [credit, setCredit] = useState(true);
  const [cabinState, setCabinState] = useState<{ kind: 'idle' | 'saving' | 'sent' } | { kind: 'error'; message: string; signIn: boolean }>({ kind: 'idle' });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const displayName = profile?.name || name;
  const resolvedCampus = profile?.campus ?? campus;
  const campusLabel =
    resolvedCampus === '128'
      ? 'Sector 128 Campus, Jaypee Wish Town, Noida'
      : 'Sector 62 Campus, A-10, Noida';
  const statusNow = teacher ? teacherAt(teacher, day, minute) : { now: null, next: null, today: [] };
  const isBusy = Boolean(statusNow.now);
  const badgeText = isBusy ? `In ${statusNow.now?.room}` : teacher ? 'Free now' : 'Active';

  const submitCabin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCabinState({ kind: 'saving' });
    const res = await request('/api/rooms/cabins', {
      method: 'POST',
      body: { campus: resolvedCampus, teacher: displayName, cabin: cabinInput, credit },
    });
    if (res.ok) {
      setCabinState({ kind: 'sent' });
      return;
    }
    const signIn = res.status === 401;
    setCabinState({ kind: 'error', signIn, message: signIn ? 'Sign in to add a cabin.' : messageFor(res) });
  };

  const shareProfile = () => {
    const text = `${displayName}${profile?.email ? ` · ${profile.email}` : ''} (${campusLabel})`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
      toast.success('Copied faculty details');
    }
  };

  return (
    <div
      className="fp-backdrop"
      role="presentation"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fp-modal" role="dialog" aria-modal="true" aria-labelledby="fp-modal-name">
        <div className="fp-head">
          <button type="button" className="fp-icon-btn" onClick={onClose} aria-label="Back">
            <ArrowLeft size={16} />
          </button>
          <span className="fp-head-title">
            <GraduationCap size={17} className="fp-accent" aria-hidden="true" />
            Faculty Profile
          </span>
          <div className="fp-head-actions">
            <button type="button" className="fp-icon-btn" onClick={shareProfile} aria-label="Share faculty details">
              <Share2 size={15} />
            </button>
            <button type="button" className="fp-icon-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="fp-body">
          <section className="fp-card">
            <div className="fp-hero">
              <div className="fp-photo">
                {profile?.photo && !imgFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.photo}
                    alt={displayName}
                    onError={() => setImgFailed(true)}
                  />
                ) : (
                  <span className="fp-initials">{initialsOf(displayName)}</span>
                )}
              </div>

              <div className="fp-meta">
                <div className="fp-badges">
                  <span className={`fp-status${isBusy ? ' is-busy' : ''}`}>
                    <span className="fp-dot" aria-hidden="true" />
                    {badgeText}
                  </span>
                  <span className="fp-role-pill">{shortDesignation(profile?.designation)}</span>
                </div>
                <h2 id="fp-modal-name" className="fp-name">{displayName}</h2>
                {profile?.designation && (
                  <p className="fp-desig">{profile.designation}</p>
                )}
                <p className="fp-info-line">
                  <MapPin size={14} className="fp-accent" aria-hidden="true" />
                  <span>{campusLabel}</span>
                </p>
                <p className="fp-info-line">
                  <Phone size={14} className="fp-accent" aria-hidden="true" />
                  <span>Intercom: Campus Exchange EPABX</span>
                </p>
                {profile?.email && (
                  <p className="fp-info-line">
                    <Mail size={14} className="fp-accent" aria-hidden="true" />
                    <a href={`mailto:${profile.email}`} className="fp-email">{profile.email}</a>
                  </p>
                )}
              </div>
            </div>

            <div className="fp-cabin-bar">
              <div className="fp-cabin-left">
                <MapPin size={15} className="fp-cabin-pin" aria-hidden="true" />
                <div>
                  <strong>Cabin</strong>{' '}
                  <span className="fp-muted">
                    {cabin ? `${cabin}${cabinBy ? ` · added by ${cabinBy}` : ''}` : 'Not added yet'}
                  </span>
                </div>
              </div>
              {cabinState.kind === 'sent' ? (
                <span className="small fp-accent">Sent for review</span>
              ) : (
                <button
                  type="button"
                  className="fp-cabin-btn"
                  onClick={() => setCabinOpen(v => !v)}
                >
                  <Pencil size={13} aria-hidden="true" />
                  {cabin ? 'Edit Cabin' : 'Add Cabin'}
                </button>
              )}
            </div>

            {cabinOpen && cabinState.kind !== 'sent' && (
              <form className="stack stack-xs" style={{ marginTop: 10 }} onSubmit={e => void submitCabin(e)}>
                <input
                  className="input"
                  value={cabinInput}
                  onChange={e => setCabinInput(e.target.value)}
                  placeholder="e.g. FF-12, ABB-1"
                  maxLength={60}
                  required
                  autoFocus
                />
                <label className="check small">
                  <input type="checkbox" checked={credit} onChange={e => setCredit(e.target.checked)} />
                  Show my name as contributor
                </label>
                <div className="row" style={{ gap: 8 }}>
                  <button type="submit" className="btn btn-brand btn-sm" disabled={cabinState.kind === 'saving' || cabinInput.trim().length < 2}>
                    {cabinState.kind === 'saving' ? 'Sending…' : 'Send for review'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCabinOpen(false)}>
                    Cancel
                  </button>
                </div>
                {cabinState.kind === 'error' && (
                  <p className="small text-danger" role="alert" style={{ margin: 0 }}>
                    {cabinState.message}{' '}
                    {cabinState.signIn && <Link href="/sign-in?next=/rooms">Sign in</Link>}
                  </p>
                )}
              </form>
            )}

            <div className="fp-actions">
              {profile?.email ? (
                <a className="fp-btn fp-btn-primary" href={`mailto:${profile.email}`}>
                  <Mail size={15} aria-hidden="true" />
                  Email Faculty
                </a>
              ) : (
                <span className="fp-btn fp-btn-muted" aria-disabled="true">
                  <Mail size={15} aria-hidden="true" />
                  No Email Listed
                </span>
              )}
              {profile?.bioUrl ? (
                <a className="fp-btn fp-btn-secondary" href={profile.bioUrl} target="_blank" rel="noopener noreferrer">
                  <Calendar size={15} aria-hidden="true" />
                  View Bio
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              ) : (
                <span className="fp-btn fp-btn-muted" aria-disabled="true">
                  <Calendar size={15} aria-hidden="true" />
                  No Bio Link
                </span>
              )}
            </div>
          </section>

          <section className="fp-card">
            <div className="fp-sched-head">
              <div>
                <h3 className="fp-sched-title">Weekly Teaching Schedule</h3>
                <p className="fp-muted small" style={{ margin: 0 }}>Class commitments and venue room assignments.</p>
              </div>
              <button type="button" className="fp-back-pill" onClick={onClose}>
                Back to Directory
              </button>
            </div>

            {!teacher ? (
              <p className="fp-muted small" style={{ margin: '12px 0 0' }}>
                No timetable classes matched this faculty name yet. Showing official JIIT profile details above.
              </p>
            ) : (
              <div className="fp-days">
                {DAYS_LIST.map(d => {
                  const sessions = teacher.slots
                    .filter(s => s.day === d.day)
                    .sort((a, b) => a.start - b.start);
                  const isToday = d.day === day;
                  return (
                    <div key={d.day} className={`fp-day-card${isToday ? ' is-today' : ''}`}>
                      <div className="fp-day-head">
                        <strong>{d.name}{isToday ? ' · Today' : ''}</strong>
                        <span className={sessions.length ? 'fp-muted small' : 'fp-free-label'}>
                          {sessions.length ? `${sessions.length} Session${sessions.length === 1 ? '' : 's'}` : 'Free'}
                        </span>
                      </div>
                      {sessions.length === 0 ? (
                        <p className="fp-day-empty">No scheduled lectures (Likely in cabin / office hours)</p>
                      ) : (
                        <ul className="fp-sessions">
                          {sessions.map((s, idx) => {
                            const isLab = s.end - s.start >= 90;
                            return (
                              <li key={`${s.day}-${s.start}-${s.room}-${idx}`} className="fp-session">
                                <div className="fp-session-top">
                                  <strong className="fp-session-room">
                                    <MapPin size={13} aria-hidden="true" />
                                    Room {s.room}
                                  </strong>
                                  <span className="fp-session-time">
                                    {clock(s.start)} – {clock(s.end)}
                                  </span>
                                </div>
                                <div className="fp-session-foot">
                                  <span className="fp-muted small">
                                    {s.end - s.start >= 90 ? 'Practical / Lab Block' : 'Lecture / Tutorial'}
                                  </span>
                                  <span className={`fp-type-pill${isLab ? ' is-lab' : ''}`}>
                                    {isLab ? 'Practical Lab' : 'Class'}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
