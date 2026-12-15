'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  HackathonItem,
  HackathonLevel,
  HackathonMode,
  HackathonScope,
  ParticipationStatus,
} from '@/lib/hackathons';

interface HackathonEditorModalProps {
  initialItem: HackathonItem | null;
  onClose: () => void;
  onSave: (item: HackathonItem) => void;
}

function splitTags(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function HackathonEditorModal({
  initialItem,
  onClose,
  onSave,
}: HackathonEditorModalProps) {
  const isEditing = initialItem !== null;

  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [organizer, setOrganizer] = useState(initialItem?.organizer ?? '');
  const [level, setLevel] = useState<HackathonLevel>(initialItem?.level ?? 'NATIONAL');
  const [mode, setMode] = useState<HackathonMode>(initialItem?.mode ?? 'OFFLINE');
  const [scope, setScope] = useState<HackathonScope>(initialItem?.scope ?? 'NEAR_COLLEGE');
  const [city, setCity] = useState(initialItem?.city ?? 'Noida');
  const [stateName, setStateName] = useState(initialItem?.state ?? 'Uttar Pradesh');
  const [venue, setVenue] = useState(initialItem?.venue ?? '');
  const [registrationDeadline, setRegistrationDeadline] = useState(
    initialItem?.registrationDeadline ?? '2027-01-15',
  );
  const [eventStartDate, setEventStartDate] = useState(
    initialItem?.eventStartDate ?? '2027-01-25',
  );
  const [eventEndDate, setEventEndDate] = useState(
    initialItem?.eventEndDate ?? '2027-01-26',
  );
  const [teamMin, setTeamMin] = useState(String(initialItem?.teamMin ?? 2));
  const [teamMax, setTeamMax] = useState(String(initialItem?.teamMax ?? 4));
  const [teamCurrentCount, setTeamCurrentCount] = useState(
    String(initialItem?.teamCurrentCount ?? 1),
  );
  const [prizePool, setPrizePool] = useState(initialItem?.prizePool ?? '');
  const [tracksInput, setTracksInput] = useState(
    initialItem?.tracks.join(', ') ?? 'AI/ML, Web Dev',
  );
  const [rolesInput, setRolesInput] = useState(
    initialItem?.lookingForRoles.join(', ') ?? '',
  );
  const [url, setUrl] = useState(initialItem?.url ?? 'https://');
  const [status, setStatus] = useState<ParticipationStatus>(
    initialItem?.status ?? 'SHORTLISTED',
  );
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [error, setError] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !city.trim()) {
      setError('Title and City are required.');
      return;
    }

    const parsedMin = Math.max(1, Number(teamMin) || 1);
    const parsedMax = Math.max(parsedMin, Number(teamMax) || parsedMin);
    const parsedCurrent = Math.min(parsedMax, Math.max(0, Number(teamCurrentCount) || 1));

    const saved: HackathonItem = {
      id: initialItem?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      organizer: organizer.trim() || 'Student / Community Added',
      level,
      mode,
      scope,
      city: city.trim(),
      state: stateName.trim() || 'India',
      venue: venue.trim() || city.trim(),
      registrationDeadline,
      eventStartDate,
      eventEndDate: eventEndDate >= eventStartDate ? eventEndDate : eventStartDate,
      teamMin: parsedMin,
      teamMax: parsedMax,
      prizePool: prizePool.trim() || 'TBA',
      tracks: splitTags(tracksInput),
      url: url.trim().startsWith('http') ? url.trim() : '',
      description: description.trim() || 'Student-added hackathon entry.',
      status,
      pinned: initialItem?.pinned ?? true,
      teamCurrentCount: parsedCurrent,
      lookingForRoles: splitTags(rolesInput),
      notes: notes.trim(),
      isCustom: initialItem?.isCustom ?? true,
    };

    onSave(saved);
  }

  return (
    <div
      className="jt-hack-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hackathon-modal-title"
    >
      <div className="jt-hack-modal">
        <div className="jt-hack-modal-head">
          <div>
            <h2 id="hackathon-modal-title">
              {isEditing ? 'Edit Hackathon' : 'Add Hackathon to Your List'}
            </h2>
            <p>Customize dates, city/location scope, team roles, or add a new event.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="jt-hack-icon-btn"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="jt-hack-modal-form">
          {error && <p className="jt-hack-modal-error">{error}</p>}

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Hackathon Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Smart India Hackathon / HackDelhi"
              />
            </label>
            <label className="jt-hack-field">
              <span>Organizer</span>
              <input
                type="text"
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                placeholder="e.g. MoE / JIIT / Devfolio"
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Level</span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as HackathonLevel)}
              >
                <option value="NATIONAL">National (SIH, etc.)</option>
                <option value="COLLEGE">College (JIIT)</option>
                <option value="REGIONAL">Regional / Inter-College</option>
                <option value="CORPORATE">Corporate Challenge</option>
              </select>
            </label>

            <label className="jt-hack-field">
              <span>Mode</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as HackathonMode)}
              >
                <option value="OFFLINE">Offline</option>
                <option value="ONLINE">Online</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </label>

            <label className="jt-hack-field">
              <span>Location Bucket</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as HackathonScope)}
              >
                <option value="NEAR_COLLEGE">Near College (JIIT / NCR)</option>
                <option value="OTHER_CITY">City / Outstation</option>
                <option value="ONLINE_NATIONAL">Online / Pan-India</option>
              </select>
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>City *</span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Noida, Jaipur, Mumbai..."
              />
            </label>
            <label className="jt-hack-field">
              <span>State</span>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Uttar Pradesh"
              />
            </label>
            <label className="jt-hack-field">
              <span>Venue / Campus</span>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="JIIT Sec 62 / Online"
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Reg. Deadline</span>
              <input
                type="date"
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Event Start</span>
              <input
                type="date"
                value={eventStartDate}
                onChange={(e) => setEventStartDate(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Event End</span>
              <input
                type="date"
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Min Team Size</span>
              <input
                type="number"
                min={1}
                max={10}
                value={teamMin}
                onChange={(e) => setTeamMin(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Max Team Size</span>
              <input
                type="number"
                min={1}
                max={10}
                value={teamMax}
                onChange={(e) => setTeamMax(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Your Team Members</span>
              <input
                type="number"
                min={0}
                max={10}
                value={teamCurrentCount}
                onChange={(e) => setTeamCurrentCount(e.target.value)}
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Prize Pool</span>
              <input
                type="text"
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                placeholder="INR 1,00,000 + Internships"
              />
            </label>
            <label className="jt-hack-field">
              <span>Participation Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ParticipationStatus)}
              >
                <option value="EXPLORING">Exploring</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="FORMING_TEAM">Forming Team</option>
                <option value="REGISTERED">Registered</option>
                <option value="SUBMITTED">Submitted</option>
              </select>
            </label>
          </div>

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Tracks (comma-separated)</span>
              <input
                type="text"
                value={tracksInput}
                onChange={(e) => setTracksInput(e.target.value)}
                placeholder="AI/ML, FinTech, Web3"
              />
            </label>
            <label className="jt-hack-field">
              <span>Looking For Roles (comma-separated)</span>
              <input
                type="text"
                value={rolesInput}
                onChange={(e) => setRolesInput(e.target.value)}
                placeholder="Backend, UI/UX, Pitching"
              />
            </label>
          </div>

          <label className="jt-hack-field">
            <span>Official Link (https://...)</span>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://devfolio.co/..."
            />
          </label>

          <label className="jt-hack-field">
            <span>Description</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Eligibility, problem statement format, internal JIIT round notes..."
            />
          </label>

          <label className="jt-hack-field">
            <span>Personal / Team Notes</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Need 1 frontend dev from Sec 62"
            />
          </label>

          <div className="jt-hack-modal-actions">
            <button type="button" onClick={onClose} className="jt-hack-btn-soft">
              Cancel
            </button>
            <button type="submit" className="jt-hack-btn-primary">
              {isEditing ? 'Save Changes' : 'Add Hackathon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
