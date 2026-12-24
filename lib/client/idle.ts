/** Shared by the inactivity sign-out and its setting. */
export const IDLE_KEY = 'jt-idle-timeout';
export const LAST_ACTIVE_KEY = 'jt-last-active';
export const IDLE_DEFAULT_MIN = 60;
export const IDLE_CHOICES = [
  { minutes: 15, label: '15 minutes' },
  { minutes: 30, label: '30 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 240, label: '4 hours' },
  { minutes: 0, label: 'Never' },
] as const;

export function idleMinutes(): number {
  try {
    const raw = window.localStorage.getItem(IDLE_KEY);
    if (raw === null) return IDLE_DEFAULT_MIN;
    const value = Number(JSON.parse(raw));
    return IDLE_CHOICES.some(choice => choice.minutes === value) ? value : IDLE_DEFAULT_MIN;
  } catch {
    return IDLE_DEFAULT_MIN;
  }
}
