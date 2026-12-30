/** Calendar month in India, independent of the server timezone. */
export function indiaMonth(now = new Date()) {
  const offset = 330 * 60_000;
  const local = new Date(now.getTime() + offset);
  const start = delta => new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + delta, 1) - offset);
  return { gte: start(0), lt: start(1) };
}

export function milestone(count) {
  if (count >= 25) return 'Vault mentor';
  if (count >= 10) return 'Study guide';
  if (count >= 5) return 'Regular contributor';
  return count > 0 ? 'Contributor' : null;
}

// Only a top-ten snapshot is needed to decide podium eligibility.
export function podium(count, scores) {
  if (!count) return null;
  const rank = 1 + scores.filter(score => score > count).length;
  return rank <= 3 ? rank : null;
}
