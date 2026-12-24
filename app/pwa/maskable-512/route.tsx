import { appIcon } from '@/lib/site/app-icon';

export const dynamic = 'force-static';

export function GET() {
  return appIcon(512, { safe: true });
}
