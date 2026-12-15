function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDate(isoDate) {
  return isoDate.replace(/-/g, '');
}

function nextDayIcsDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

export function buildHackathonsIcs(items) {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JIIT Toppers Hackathons//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const item of items) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(item.registrationDeadline)) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${escapeIcsText(item.id)}-deadline@jiit-toppers`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${toIcsDate(item.registrationDeadline)}`,
        `DTEND;VALUE=DATE:${nextDayIcsDate(item.registrationDeadline)}`,
        `SUMMARY:${escapeIcsText(`[Deadline] ${item.title}`)}`,
        `LOCATION:${escapeIcsText(`${item.venue}, ${item.city}`)}`,
        `DESCRIPTION:${escapeIcsText(`Organizer: ${item.organizer}\nTeam: ${item.teamMin}-${item.teamMax}\nLink: ${item.url}`)}`,
        'END:VEVENT',
      );
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(item.eventStartDate)) {
      const endDate = /^\d{4}-\d{2}-\d{2}$/.test(item.eventEndDate)
        ? nextDayIcsDate(item.eventEndDate)
        : nextDayIcsDate(item.eventStartDate);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${escapeIcsText(item.id)}-event@jiit-toppers`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${toIcsDate(item.eventStartDate)}`,
        `DTEND;VALUE=DATE:${endDate}`,
        `SUMMARY:${escapeIcsText(`[Hackathon] ${item.title}`)}`,
        `LOCATION:${escapeIcsText(`${item.venue}, ${item.city}`)}`,
        `DESCRIPTION:${escapeIcsText(`${item.description}\nPrize: ${item.prizePool}\nLink: ${item.url}`)}`,
        'END:VEVENT',
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
