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
import { KeyboardShortcuts } from '@/components/shell/keyboard-shortcuts';
import { PortalAutoSync } from '@/components/portal/portal-auto-sync';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  return (
    <Providers>
      <IntroScreen />
      <WorldBackground />
      <Torchlight />
      <div className="shell">
        <SiteHeader viewer={toShellViewer(viewer)} />
        <main id="main" className="shell-main" tabIndex={-1} style={{ outline: 'none' }}>
          {children}
        </main>
        <NextStop />
        <SiteFooter />
        <SiteAssistant firstName={viewer.user?.name?.trim().split(/\s+/)[0] ?? null} />
        <SignInNudge state={viewer.state} />
        <ServiceWorkerSetup />
        <KeyboardShortcuts />
        <PortalAutoSync />
        <SyncAgent state={viewer.state} userId={viewer.user?.id ?? null} />
        {viewer.state === 'signed-in' && <IdleSignOut />}
      </div>
    </Providers>
  );
}
