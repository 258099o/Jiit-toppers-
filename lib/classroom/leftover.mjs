/**
 * Which Google Classroom work a student still has to do. Pure, so it is tested
 * on its own (tests/classroom-leftover.test.mjs).
 *
 * - missing: past its due time and not turned in (kept for the whole term,
 *   120 days, so nothing left over slips off the list);
 * - open: due later, or with no due date, and not turned in (undated work is
 *   kept if it was posted in the last 60 days);
 * - done: turned in or returned (only the last 14 days are shown).
 */
const DAY = 864e5;

/** Classroom gives due dates and times in UTC; a missing time means end of day. */
export function dueOf(item) {
  if (!item?.dueDate) return null;
  const { year, month, day } = item.dueDate;
  return new Date(Date.UTC(year, month - 1, day, item.dueTime?.hours ?? 23, item.dueTime?.minutes ?? 59)).toISOString();
}

export function classifyWork(course, courseWork, submissions, now = Date.now()) {
  const state = new Map((submissions ?? []).map(s => [s.courseWorkId, s]));
  return (courseWork ?? []).flatMap(w => {
    const due = dueOf(w);
    const at = due ? Date.parse(due) : null;
    const sub = state.get(w.id);
    const done = sub?.state === 'TURNED_IN' || sub?.state === 'RETURNED';
    const posted = w.creationTime ? Date.parse(w.creationTime) : now;
    if (done) {
      if ((at ?? posted) < now - 14 * DAY) return [];
    } else if (at === null) {
      if (posted < now - 60 * DAY) return [];
    } else if (at < now - 120 * DAY || at > now + 60 * DAY) {
      return [];
    }
    return [{
      id: w.id,
      course,
      title: w.title,
      due,
      link: w.alternateLink,
      type: w.workType ?? 'ASSIGNMENT',
      state: done ? 'done' : at !== null && at < now ? 'missing' : 'open',
    }];
  });
}

const RANK = { missing: 0, open: 1, done: 2 };
/** Overdue first (oldest first), then by due date, undated last, then turned in. */
export function sortWork(items) {
  return items.slice().sort((a, b) => RANK[a.state] - RANK[b.state] || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title));
}

export function leftoverSummary(items, now = Date.now()) {
  const left = items.filter(w => w.state !== 'done');
  return {
    left: left.length,
    overdue: left.filter(w => w.state === 'missing').length,
    dueSoon: left.filter(w => w.state === 'open' && w.due && Date.parse(w.due) - now <= 2 * DAY).length,
    done: items.length - left.length,
  };
}
