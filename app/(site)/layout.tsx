import { getViewer, toShellViewer } from '@/lib/auth/viewer';
import { Providers } from '@/components/shell/providers';
import { SiteFooter } from '@/components/shell/site-footer';
import { SiteHeader } from '@/components/shell/site-header';
import { SiteAssistant } from '@/components/shell/site-assistant';
import { NextStop } from '@/components/shell/next-stop';
import { WorldBackground } from '@/components/world/world-background';
import { Torchlight } from '@/components/ui/torchlight';
import { SignInNudge } from '@/components/shell/sign-in-nudge';
import { SyncAgent } from '@/components/shell/sync-agent';
import { IntroScreen } from '@/components/shell/intro-screen';
import { IdleSignOut } from '@/components/shell/idle-sign-out';
import { ServiceWorkerSetup } from '@/components/shell/app-install';
import { CanonicalHostGuard } from '@/components/shell/canonical-host-guard';
import { KeyboardShortcuts } from '@/components/shell/keyboard-shortcuts';
import { PortalAutoSync } from '@/components/portal/portal-auto-sync';
import { PortalBridge } from '@/components/portal/portal-bridge';
import { ReminderAgent } from '@/components/automation/reminder-agent';
import { RoomShareAgent } from '@/components/rooms/rooms-board';
import { ClassroomProvider } from '@/components/classroom/classroom-provider';
import { classroomConfig } from '@/lib/server/classroom';
import type { ClassroomAvailability } from '@/lib/classroom/client-resource.mjs';
import { FestivalGreeting } from '@/components/shell/festival-greeting';
import '@/components/shell/phone.css';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const firstName = viewer.user?.name?.trim().split(/\s+/)[0] ?? null;
  const availability: ClassroomAvailability = viewer.user
    ? classroomConfig() ? 'available' : 'unconfigured'
    : viewer.state === 'signed-out' ? 'signed-out'
    : viewer.state === 'unconfigured' ? 'unconfigured' : 'error';
  return (
    <Providers>
      <ClassroomProvider key={JSON.stringify([viewer.user?.id ?? null, availability])} availability={availability}>
        <IntroScreen />
        <WorldBackground />
        <Torchlight />
        <div className="shell">
          <SiteHeader viewer={toShellViewer(viewer)} />
          <main id="main" className="shell-main" tabIndex={-1} style={{ outline: 'none' }}>
            <FestivalGreeting firstName={firstName} />
            {children}
          </main>
          <NextStop />
          <SiteFooter />
          <SiteAssistant firstName={firstName} />
          <SignInNudge state={viewer.state} />
          <ServiceWorkerSetup />
          <CanonicalHostGuard env={process.env.VERCEL_ENV} />
          <KeyboardShortcuts />
          <PortalBridge />
          <PortalAutoSync />
          <ReminderAgent />
          <RoomShareAgent signedIn={viewer.state === 'signed-in'} />
          <SyncAgent state={viewer.state} userId={viewer.user?.id ?? null} />
          {viewer.state === 'signed-in' && <IdleSignOut />}
        </div>
      </ClassroomProvider>
    </Providers>
  );
}
