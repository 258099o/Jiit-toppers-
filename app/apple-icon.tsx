import { appIcon } from '@/lib/site/app-icon';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  // iOS rounds the corners itself.
  return appIcon(180, { rounded: false });
}
