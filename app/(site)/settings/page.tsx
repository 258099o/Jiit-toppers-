import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, Database, LayoutDashboard, Palette, ShieldCheck, UserRound } from 'lucide-react';
import { DataActions, NotificationPreferences, ResetDashboard } from '@/components/settings/settings-panels';
import { ThemeSelector } from '@/components/shell/theme';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };
export const dynamic = 'force-dynamic';

async function loadPreferences(userId: string) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await prisma.userPreference.findUnique({ where: { userId }, select: { notifyReplies: true, notifyModeration: true, notifyAnnouncements: true } });
  } catch {
    return null;
  }
}

function Section({ id, icon, title, description, children }: { id: string; icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card stack" aria-labelledby={`${id}-title`} style={{ scrollMarginTop: 96 }}>
      <div>
        <h2 id={`${id}-title`} className="h4 row">{icon}{title}</h2>
        <p className="small muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const viewer = await getViewer();
  const user = viewer.user;
  const prefs = user ? await loadPreferences(user.id) : null;

  return (
    <div className="container container-narrow stack stack-lg">
      <PageHeader eyebrow="Account" title="Settings" lead="Appearance, notifications, your data and your account." />

      <nav className="chip-group" aria-label="Settings sections">
        {[['appearance', 'Appearance'], ['notifications', 'Notifications'], ['dashboard', 'Dashboard'], ['data', 'Data & privacy']].map(([id, label]) => <a key={id} className="chip" href={`#${id}`}>{label}</a>)}
        <Link className="chip" href="/account">Profile</Link>
      </nav>

      <Section id="appearance" icon={<Palette size={18} aria-hidden="true" />} title="Appearance" description="Saved in this browser. System follows your device setting.">
        <ThemeSelector />
      </Section>

      {!user ? (
        <ViewerGate viewer={viewer} next="/settings" feature="account settings" />
      ) : (
        <>
          <Section id="notifications" icon={<Bell size={18} aria-hidden="true" />} title="Notifications" description="In-app notifications, shown under the bell. We don't send email or push notifications.">
            <NotificationPreferences initial={{ notifyReplies: prefs?.notifyReplies ?? true, notifyModeration: prefs?.notifyModeration ?? true, notifyAnnouncements: prefs?.notifyAnnouncements ?? true }} />
          </Section>
          <Section id="dashboard" icon={<LayoutDashboard size={18} aria-hidden="true" />} title="Dashboard" description="Choose widgets from the Customize button on your dashboard, or reset to the default.">
            <div className="row" style={{ gap: 8 }}><Link className="btn btn-soft" href="/dashboard">Open dashboard</Link><ResetDashboard /></div>
          </Section>
          <Section id="data" icon={<Database size={18} aria-hidden="true" />} title="Data & privacy" description="Your academic records, applications and resumes are visible only to you. Moderators cannot read them.">
            <DataActions />
          </Section>
          <p className="tiny muted row" style={{ gap: 6 }}><ShieldCheck size={13} aria-hidden="true" /> Signed in as {viewer.email}. <Link href="/account" className="row" style={{ gap: 4 }}><UserRound size={12} aria-hidden="true" /> Edit profile</Link></p>
        </>
      )}
    </div>
  );
}
