/**
 * The address of a Google profile photo, or null. Only Google's own photo host
 * is accepted, so a profile can never make the site load anything else.
 */
export function googlePhoto(value) {
  if (typeof value !== 'string' || value.length > 500) return null;
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === 'https:' && hostname.endsWith('.googleusercontent.com') ? value : null;
  } catch {
    return null;
  }
}
