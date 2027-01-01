import type { Metadata } from 'next';
import { PerformanceSetting } from '@/components/settings/performance-setting';
import { DisplayModesSetting } from '@/components/settings/display-modes-setting';
import { GetAndroidApp } from '@/components/shell/app-install';
import { IdleSetting } from '@/components/settings/idle-setting';
import { LocalAiSettings } from '@/components/settings/local-ai-settings';
import { SyncStatus } from '@/components/settings/sync-status';
import Link from 'next/link';
import { Bell, CloudSun, Database, LayoutDashboard, Palette, ShieldCheck, UserRound, RefreshCw, Cpu } from 'lucide-react';
import { DataActions, NotificationPreferences, ResetDashboard } from '@/components/settings/settings-panels';
import { TwoFactorPanel } from '@/components/settings/two-factor-panel';
import { ThemeSelector } from '@/components/shell/theme';
import { ViewerGate } from '@/components/shell/viewer-gate';
import { WorldSettings } from '@/components/world/world-settings';
import { PageHeader } from '@/components/ui/display';
import { getViewer } from '@/lib/auth/viewer';
import { studentDb } from '@/lib/db/as-student';
import { isDatabaseConfigured } from '@/lib/prisma';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };
export const dynamic = 'force-dynamic';

async function loadPreferences(userId: string) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await studentDb(userId).userPreference.findUnique({ where: { userId }, select: { notifyReplies: true, notifyModeration: true, notifyAnnouncements: true } });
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
      <PageHeader title="Settings" lead="Appearance, the fort world, notifications and your data." />

      <nav className="chip-group" aria-label="Settings sections">
        {[['appearance', 'Appearance'], ['ai', 'Free AI'], ['world', 'Fort world'], ...(user ? [['sync', 'Sync'], ['notifications', 'Notifications'], ['dashboard', 'Dashboard']] : []), ['data', 'Data & privacy']].map(([id, label]) => <a key={id} className="chip" href={`#${id}`}>{label}</a>)}
        {user && <Link className="chip" href="/account">Profile</Link>}
      </nav>

      <Section id="appearance" icon={<Palette size={18} aria-hidden="true" />} title="Appearance" description="Choose Light or Dark for the interface. Your setting follows your account when signed in; the background always follows real time at JIIT Noida.">
        <ThemeSelector />
        <PerformanceSetting />
          <DisplayModesSetting />
        <div className="stack stack-xs"><span className="strong small">Use it as an app</span><p className="small muted" style={{ margin: 0 }}>Install it on your phone or laptop: it opens like an app and keeps working offline.</p><GetAndroidApp /></div>
      </Section>

      <Section id="ai" icon={<Cpu size={18} aria-hidden="true" />} title="Topper's free AI" description="An AI tutor that runs on your own device, free and private.">
        <LocalAiSettings />
      </Section>

      <Section id="world" icon={<CloudSun size={18} aria-hidden="true" />} title="Fort world" description="The fort behind every page shows the weather on campus and dresses up for festivals.">
        <WorldSettings />
      </Section>

      {!user ? (
        <>
          <ViewerGate viewer={viewer} next="/settings" feature="account settings" />
          <Section id="data" icon={<Database size={18} aria-hidden="true" />} title="Data & privacy" description="How your data is handled, before and after you sign in.">
            <ul className="stack stack-sm small" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Your academic records, applications and resumes are visible only to you. Moderators cannot read them.</li>
              <li>Your JIIT portal password is never stored. It is sent once over HTTPS to the official portal to start a session.</li>
              <li>Before you sign in, your timetable, planners and appearance choices stay in this browser; after, they are kept in your account too. Weather comes from Open-Meteo for the campus location; nothing about you is sent.</li>
              <li>Once signed in, you can export everything or delete your account from this section.</li>
            </ul>
          </Section>
        </>
      ) : (
        <>
          <Section id="sync" icon={<RefreshCw size={18} aria-hidden="true" />} title="Synced to your account" description="Your timetable, planners, trackers and settings follow you to every device you sign in on.">
            <SyncStatus />
            <IdleSetting />
          </Section>
          <Section id="security" icon={<ShieldCheck size={18} aria-hidden="true" />} title="Two-factor login" description="Protect your account with a 6-digit TOTP authenticator code and an Argon2id-hashed recovery code.">
            <TwoFactorPanel />
          </Section>
          <Section id="notifications" icon={<Bell size={18} aria-hidden="true" />} title="Notifications" description="In-app notifications, shown under the bell. We don't send email or push notifications.">
            <NotificationPreferences initial={{ notifyReplies: prefs?.notifyReplies ?? true, notifyModeration: prefs?.notifyModeration ?? true, notifyAnnouncements: prefs?.notifyAnnouncements ?? true }} />
          </Section>
          <Section id="dashboard" icon={<LayoutDashboard size={18} aria-hidden="true" />} title="Dashboard" description="Choose widgets from the Customize button on your dashboard, or reset to the default.">
            <div className="row" style={{ gap: 8 }}><Link className="btn btn-soft" href="/dashboard">Open dashboard</Link><ResetDashboard /></div>
          </Section>
          <Section id="data" icon={<Database size={18} aria-hidden="true" />} title="Data & privacy" description="Your academic records, applications and resumes are visible only to you. Moderators cannot read them.">
            <DataActions />
          </Section>
          <p className="tiny muted row on-sky" style={{ gap: 6 }}><ShieldCheck size={13} aria-hidden="true" /> Signed in as {viewer.email}. <Link href="/account" className="row" style={{ gap: 4 }}><UserRound size={12} aria-hidden="true" /> Edit profile</Link></p>
        </>
      )}
    </div>
  );
}
