import { appIcon } from '@/lib/site/app-icon';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  // iOS cannot show transparency, so the crest sits on navy.
  return appIcon(180, { backdrop: true });
}
