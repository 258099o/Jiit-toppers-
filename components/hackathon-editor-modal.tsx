'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  HackathonItem,
  HackathonLevel,
  HackathonMode,
  HackathonScope,
} from '@/lib/hackathons';
import {
  validateHackathonSubmission,
  type ValidatedHackathonPayload,
} from '@/lib/hackathon-validation';

interface HackathonEditorModalProps {
  modeType: 'STUDENT_REQUEST' | 'ADMIN_EDIT' | 'ADMIN_APPROVE';
  initialItem: HackathonItem | null;
  onClose: () => void;
  onSubmit: (payload: ValidatedHackathonPayload) => Promise<{ ok: boolean; error?: string }>;
}

function splitTags(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function HackathonEditorModal({
  modeType,
  initialItem,
  onClose,
  onSubmit,
}: HackathonEditorModalProps) {
  const isStudentRequest = modeType === 'STUDENT_REQUEST';

  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [organizer, setOrganizer] = useState(initialItem?.organizer ?? '');
  const [level, setLevel] = useState<HackathonLevel>(initialItem?.level ?? 'NATIONAL');
  const [mode, setMode] = useState<HackathonMode>(initialItem?.mode ?? 'OFFLINE');
  const [scope, setScope] = useState<HackathonScope>(initialItem?.scope ?? 'NEAR_COLLEGE');
  const [city, setCity] = useState(initialItem?.city ?? '');
  const [stateName, setStateName] = useState(initialItem?.state ?? '');
  const [venue, setVenue] = useState(initialItem?.venue ?? '');
  const [registrationDeadline, setRegistrationDeadline] = useState(
    initialItem?.registrationDeadline ?? '',
  );
  const [eventStartDate, setEventStartDate] = useState(initialItem?.eventStartDate ?? '');
  const [eventEndDate, setEventEndDate] = useState(initialItem?.eventEndDate ?? '');
  const [teamMin, setTeamMin] = useState(String(initialItem?.teamMin ?? 2));
  const [teamMax, setTeamMax] = useState(String(initialItem?.teamMax ?? 4));
  const [prizePool, setPrizePool] = useState(initialItem?.prizePool ?? '');
  const [tracksInput, setTracksInput] = useState(initialItem?.tracks.join(', ') ?? '');
  const [url, setUrl] = useState(initialItem?.url ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [submittedByName, setSubmittedByName] = useState(initialItem?.submittedByName ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const candidate = {
      title,
      organizer,
      level,
      mode,
      scope,
      city,
      state: stateName,
      venue,
      registrationDeadline,
      eventStartDate,
      eventEndDate,
      teamMin: Number(teamMin),
      teamMax: Number(teamMax),
      prizePool,
      tracks: splitTags(tracksInput),
      url,
      description,
      notes,
      ...(submittedByName.trim() ? { submittedByName } : {}),
    };

    const validated = validateHackathonSubmission(candidate);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmit(validated.data);
      if (!result.ok) {
        setError(result.error || 'Could not submit hackathon.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const heading =
    modeType === 'ADMIN_APPROVE'
      ? 'Verify & Approve Hackathon'
      : modeType === 'ADMIN_EDIT'
        ? 'Admin: Edit Hackathon'
        : 'Request Hackathon';

  const subtitle =
    modeType === 'STUDENT_REQUEST'
      ? 'Complete all required fields and provide a real https:// official portal URL. Your request goes to Admin for verification before appearing.'
      : 'Review every field and verify the official HTTPS link before saving or publishing.';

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
            <h2 id="hackathon-modal-title">{heading}</h2>
            <p>{subtitle}</p>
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
          {error && <p className="jt-hack-modal-error" role="alert">{error}</p>}

          {isStudentRequest && (
            <p className="jt-hack-modal-hint">
              Fake, placeholder, localhost, or unreachable domains are rejected automatically.
              Approved hackathons auto-delete once their end date passes.
            </p>
          )}

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Hackathon Title *</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Smart India Hackathon"
              />
            </label>
            <label className="jt-hack-field">
              <span>Organizer *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                placeholder="e.g. Ministry of Education / IIIT-Delhi"
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Level *</span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as HackathonLevel)}
              >
                <option value="NATIONAL">National Hackathon</option>
                <option value="COLLEGE">College (JIIT)</option>
                <option value="REGIONAL">Regional / Inter-College</option>
                <option value="CORPORATE">Corporate Challenge</option>
              </select>
            </label>

            <label className="jt-hack-field">
              <span>Mode *</span>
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
              <span>Location Category *</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as HackathonScope)}
              >
                <option value="NEAR_COLLEGE">Near College (JIIT / NCR)</option>
                <option value="OTHER_CITY">City / Outstation</option>
                <option value="ONLINE_NATIONAL">National / Online</option>
              </select>
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>City *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Noida, Jaipur, Mumbai"
              />
            </label>
            <label className="jt-hack-field">
              <span>State *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Uttar Pradesh"
              />
            </label>
            <label className="jt-hack-field">
              <span>Venue / Campus *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="JIIT Sec 62 / Online"
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Reg. Deadline *</span>
              <input
                type="date"
                required
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Event Start *</span>
              <input
                type="date"
                required
                value={eventStartDate}
                onChange={(e) => setEventStartDate(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Event End *</span>
              <input
                type="date"
                required
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-3">
            <label className="jt-hack-field">
              <span>Min Team Size *</span>
              <input
                type="number"
                required
                min={1}
                max={10}
                value={teamMin}
                onChange={(e) => setTeamMin(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Max Team Size *</span>
              <input
                type="number"
                required
                min={1}
                max={10}
                value={teamMax}
                onChange={(e) => setTeamMax(e.target.value)}
              />
            </label>
            <label className="jt-hack-field">
              <span>Prize Pool *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                placeholder="INR 1,00,000"
              />
            </label>
          </div>

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Official HTTPS URL *</span>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://devfolio.co/..."
              />
            </label>
            <label className="jt-hack-field">
              <span>Tracks (comma-separated) *</span>
              <input
                type="text"
                required
                value={tracksInput}
                onChange={(e) => setTracksInput(e.target.value)}
                placeholder="AI/ML, FinTech, Web3"
              />
            </label>
          </div>

          <label className="jt-hack-field">
            <span>Description (min 20 chars) *</span>
            <textarea
              rows={3}
              required
              minLength={20}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Eligibility, rounds, problem statements, travel/reimbursement info..."
            />
          </label>

          <div className="jt-hack-modal-grid-2">
            <label className="jt-hack-field">
              <span>Your Name (shown as &ldquo;Suggested by ...&rdquo; once verified)</span>
              <input
                type="text"
                maxLength={80}
                value={submittedByName}
                onChange={(e) => setSubmittedByName(e.target.value)}
                placeholder="e.g. Aarav Sharma (CSE)"
              />
            </label>
            <label className="jt-hack-field">
              <span>Notes (optional)</span>
              <input
                type="text"
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Carry college ID / SPOC check"
              />
            </label>
          </div>

          <div className="jt-hack-modal-actions">
            <button type="button" onClick={onClose} className="jt-hack-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="jt-hack-btn-primary">
              {submitting
                ? 'Verifying...'
                : modeType === 'ADMIN_APPROVE'
                  ? 'Verify & Publish'
                  : modeType === 'ADMIN_EDIT'
                    ? 'Save Changes'
                    : 'Send Request to Admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
