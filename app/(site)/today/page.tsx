import { redirect } from 'next/navigation';

/** Preserve bookmarks or direct links to `/today` by routing directly to Today's dashboard. */
export default function TodayRedirectPage() {
  redirect('/dashboard');
}
