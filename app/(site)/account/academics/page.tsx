import { redirect } from 'next/navigation';

/** Academic records moved into the Academics workspace. */
export default function LegacyAcademicRecordsPage() {
  redirect('/academics?tab=records');
}
