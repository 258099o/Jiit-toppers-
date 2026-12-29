import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site/seo';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/display';
import { OWNER } from '@/lib/site/owner';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/privacy',
    title: 'Privacy Policy',
    description: 'What JIIT Toppers stores, where it lives, and how to download or delete your data.',
  }),
};

const SECTIONS: Array<{ id: string; title: string; body: React.ReactNode }> = [
  {
    id: 'account',
    title: 'Your account',
    body: (
      <>
        <p>When you sign in with Google we keep your name and email, plus anything you add to your profile: branch, campus, admission year, semester and a short bio. We use them to show your semester, your subjects and your own pages.</p>
        <p>You are signed out automatically after a period without activity. You can change how long in <Link href="/settings#sync">Settings</Link>.</p>
      </>
    ),
  },
  {
    id: 'synced',
    title: 'What syncs between your devices',
    body: (
      <>
        <p>Your timetable, exam planner, study tasks, CGPA predictor, attendance history, flashcards and study-time log are kept in your browser. When you are signed in, a copy is saved to your account so the same data appears on your phone and laptop. Signed out, it never leaves the device.</p>
        <p>You can choose to share your timetable with your batch. Signed-in students in the same campus, semester and batch then see its classes, times, rooms and teachers, and how many classmates share it, but not who. Stop sharing on the Timetable page and your shared copy is deleted.</p>
        <p>When a different person signs in on the same browser, the previous person&apos;s personal data is cleared from it first.</p>
      </>
    ),
  },
  {
    id: 'portal',
    title: 'The JIIT portal (My JIIT)',
    body: (
      <>
        <p>You sign in to the JIIT portal with Google on JIIT’s own site, so we never see a password or your Google account. The Connect add-on carries over only the session that sign-in creates. It reads it only after you press Connect, or each time you sign in to the portal if you chose “Stay connected”, passes it to My JIIT in the same browser and contacts no server itself. The session stays in that browser tab, or, if you choose “Stay connected”, on that device until JIIT ends it, you press Disconnect or you sign out of JIIT Toppers. While it lasts, attendance refreshes in the background from your browser. Requests to the portal pass through our server, which never keeps the session.</p>
        <p>Attendance, exam dates, marks, grade cards and results are saved on your device when they are fetched, so they stay readable after JIIT ends the session. When you are signed in to JIIT Toppers, that copy is also saved to your account, with your name and enrollment number, so it appears on your other devices. Fees and hostel details are only shown, never saved.</p>
        <p>You can also import a portal page yourself, by pasting its text or choosing its PDF. It is read inside your browser: the text and the file are not uploaded, and only the rows you check and save are kept, marked as imported by you.</p>
      </>
    ),
  },
  {
    id: 'classroom',
    title: 'Google Classroom',
    body: <p>Connecting Classroom asks Google for read-only access to your courses, coursework and announcements. The access token is encrypted and kept in a cookie on your device, not in our database. You can disconnect at any time from the Classroom panel or your Google account.</p>,
  },
  {
    id: 'ai',
    title: 'Topper, the assistant',
    body: <p>The free model runs entirely in your browser once downloaded, so your questions stay on your device. When the server assistant is switched on, your question and the facts it needs (such as your next class) are sent to the AI provider to write the answer. If you rate an answer while signed in, the rating and your question are saved so weak answers can be fixed. Nothing is used for advertising.</p>,
  },
  {
    id: 'public',
    title: 'What other students can see',
    body: <p>Notes you share in the study vault, posts and replies in the community, and placement experiences you submit are public to signed-in students, with your name as credit. Reports you file about content are seen only by moderators.</p>,
  },
  {
    id: 'not-collected',
    title: 'What we don’t do',
    body: (
      <ul>
        <li>No ads and no advertising or tracking scripts.</li>
        <li>No selling or sharing of your data.</li>
        <li>No access to your location: weather is for the JIIT Noida campus.</li>
        <li>No scraping of private JIIT systems: the portal is read only with your own login, when you ask.</li>
      </ul>
    ),
  },
  {
    id: 'control',
    title: 'Download or delete your data',
    body: <p>In <Link href="/settings#data">Settings</Link> you can download everything stored for your account as a file, or delete your account. Deleting removes your profile, synced data, job applications, résumés and notifications. Notes, posts and experiences you shared publicly stay for other students, without your name.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <div className="container container-narrow stack stack-lg reading-page">
      <PageHeader title="Privacy" lead="What JIIT Toppers stores, where it lives, and how to remove it." />
      <nav aria-label="On this page" className="chip-group">
        {SECTIONS.map(section => <a key={section.id} className="chip" href={`#${section.id}`}>{section.title}</a>)}
      </nav>
      {SECTIONS.map(section => (
        <section key={section.id} id={section.id} className="stack stack-sm prose" aria-labelledby={`${section.id}-title`}>
          <h2 id={`${section.id}-title`} className="h4">{section.title}</h2>
          {section.body}
        </section>
      ))}
      <p className="small muted">Questions? <Link href="/contact">Contact {OWNER.name}</Link>.</p>
    </div>
  );
}
