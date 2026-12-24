'use client';

import {
  Award,
  Calendar,
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Pencil,
  Pin,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import {
  buildTeamInviteText,
  daysUntilDate,
  type HackathonItem,
  type HackathonLevel,
  type ParticipationStatus,
} from '@/lib/hackathons';
import { validateOfficialHackathonUrl } from '@/lib/hackathon-validation';

interface HackathonCardProps {
  item: HackathonItem;
  campus: string;
  isAdmin: boolean;
  onTogglePin: (id: string) => void;
  onStatusChange: (id: string, status: ParticipationStatus) => void;
  onEdit?: (item: HackathonItem) => void;
  onDelete?: (id: string) => void;
  onExportIcs: (item: HackathonItem) => void;
}

const LEVEL_BADGE_CLASS: Record<HackathonLevel, string> = {
  NATIONAL: 'jt-hack-badge jt-hack-badge-national',
  COLLEGE: 'jt-hack-badge jt-hack-badge-college',
  REGIONAL: 'jt-hack-badge jt-hack-badge-regional',
  CORPORATE: 'jt-hack-badge jt-hack-badge-corporate',
};

export function HackathonCard({
  item,
  campus,
  isAdmin,
  onTogglePin,
  onStatusChange,
  onEdit,
  onDelete,
  onExportIcs,
}: HackathonCardProps) {
  const [copied, setCopied] = useState(false);
  const daysLeft = daysUntilDate(item.registrationDeadline);
  const safeUrl = validateOfficialHackathonUrl(item.url);

  const deadlineText =
    daysLeft === null
      ? item.registrationDeadline
      : daysLeft < 0
        ? `Closed (${item.registrationDeadline})`
        : daysLeft === 0
          ? 'Closes today!'
          : `${daysLeft}d left (${item.registrationDeadline})`;

  const deadlineClass =
    daysLeft !== null && daysLeft >= 0 && daysLeft <= 7
      ? 'jt-hack-deadline-soon'
      : daysLeft !== null && daysLeft < 0
        ? 'jt-hack-deadline-closed'
        : 'jt-hack-deadline-open';

  async function handleCopyInvite() {
    const invite = buildTeamInviteText(item, campus);
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <article
      className={`jt-hack-card jt-hack-level-${item.level.toLowerCase()}${item.pinned ? ' pinned' : ''}`}
    >
      <div>
        <div className="jt-hack-card-top">
          <div className="jt-hack-badges">
            <span className={LEVEL_BADGE_CLASS[item.level]}>{item.level}</span>
            <span className="jt-hack-badge jt-hack-badge-mode">{item.mode}</span>
            <span className="jt-hack-badge jt-hack-badge-verified" title="Verified Hackathon">
              <ShieldCheck size={11} style={{ display: 'inline', marginRight: 3, verticalAlign: '-1px' }} />
              {item.urlCheckStatus === 'VERIFIED_DEVFOLIO'
                ? 'Devfolio'
                : item.urlCheckStatus === 'VERIFIED_UNSTOP'
                  ? 'Unstop'
                  : 'Verified'}
            </span>
          </div>

          <div className="jt-hack-icon-actions">
            <button
              type="button"
              onClick={() => onTogglePin(item.id)}
              className={`jt-hack-icon-btn${item.pinned ? ' active' : ''}`}
              aria-label={item.pinned ? 'Unpin hackathon' : 'Pin hackathon'}
              title={item.pinned ? 'Pinned to your shortlist' : 'Pin to your shortlist'}
            >
              <Pin size={15} />
            </button>
            {isAdmin && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="jt-hack-icon-btn"
                aria-label={`Edit ${item.title}`}
                title="Admin: Edit hackathon details"
              >
                <Pencil size={15} />
              </button>
            )}
            {isAdmin && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="jt-hack-icon-btn danger"
                aria-label={`Remove ${item.title}`}
                title="Admin: Delete hackathon"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        <h3>{item.title}</h3>
        <p className="jt-hack-org">{item.organizer}</p>
        {(item.sourceKind === 'STUDENT_REQUEST' || item.submittedByName) && (
          <p className="jt-hack-suggested-by">
            <Award size={12} aria-hidden="true" />
            Suggested by {item.submittedByName || 'JIIT Student'}
          </p>
        )}
        <p className="jt-hack-desc">{item.description}</p>

        <div className="jt-hack-meta">
          <div className="jt-hack-meta-row">
            <MapPin size={14} />
            <span>
              <strong>{item.city}</strong>
              {item.venue && item.venue !== item.city ? ` — ${item.venue}` : ''}
            </span>
          </div>
          <div className="jt-hack-meta-row">
            <Calendar size={14} />
            <span>
              Reg: <strong className={deadlineClass}>{deadlineText}</strong> · Event:{' '}
              {item.eventStartDate}
              {item.eventEndDate !== item.eventStartDate ? ` to ${item.eventEndDate}` : ''}
            </span>
          </div>
          <div className="jt-hack-meta-row">
            <Trophy size={14} />
            <span>{item.prizePool}</span>
          </div>
          <div className="jt-hack-meta-row">
            <Users size={14} />
            <span>
              Team: {item.teamMin === item.teamMax ? item.teamMax : `${item.teamMin}-${item.teamMax}`}{' '}
              members
            </span>
          </div>
        </div>

        {item.tracks.length > 0 && (
          <div className="jt-hack-tracks">
            {item.tracks.map((track) => (
              <span key={track} className="jt-hack-track">
                {track}
              </span>
            ))}
          </div>
        )}

        {item.notes && <p className="jt-hack-note">Note: {item.notes}</p>}
      </div>

      <div className="jt-hack-card-foot">
        <select
          aria-label={`Personal status for ${item.title}`}
          value={item.status}
          onChange={(e) => onStatusChange(item.id, e.target.value as ParticipationStatus)}
          className="jt-hack-select"
        >
          <option value="EXPLORING">Exploring</option>
          <option value="SHORTLISTED">Shortlisted</option>
          <option value="FORMING_TEAM">Forming Team</option>
          <option value="REGISTERED">Registered</option>
          <option value="SUBMITTED">Submitted</option>
        </select>

        <div className="jt-hack-card-links">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="jt-hack-btn-soft"
            title="Copy team invite message for WhatsApp / Discord"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Invite'}
          </button>

          <button
            type="button"
            onClick={() => onExportIcs(item)}
            className="jt-hack-btn-soft"
            title="Export deadline & dates to .ics calendar"
          >
            <CalendarPlus size={13} />
            .ICS
          </button>

          {safeUrl.ok && (
            <a
              href={safeUrl.url}
              target="_blank"
              rel="noopener noreferrer"
              className="jt-hack-open-link"
            >
              Open
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
