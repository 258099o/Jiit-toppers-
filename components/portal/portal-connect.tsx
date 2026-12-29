'use client';

import { useState, useSyncExternalStore } from 'react';
import { Download, Link2, MonitorSmartphone, Puzzle, ShieldCheck } from 'lucide-react';
import { connectWithAddon, useConnectAddon } from '@/lib/client/connect-addon';
import { setStayConnectedPreference, stayConnectedPreference } from '@/lib/client/portal-store';
import { addonStores, connectWay, type ConnectWay } from '@/lib/portal/connect-way.mjs';
import { PortalImport } from './portal-import';
import './portal-connect.css';

/** The add-on's store pages once it is published; until then it is installed from this site's own copy. */
const STORES = addonStores({
  chrome: process.env.NEXT_PUBLIC_CONNECT_CHROME_URL,
  edge: process.env.NEXT_PUBLIC_CONNECT_EDGE_URL,
  firefox: process.env.NEXT_PUBLIC_CONNECT_FIREFOX_URL,
  any: process.env.NEXT_PUBLIC_CONNECT_ADDON_URL,
});
const ADDON_ZIP = '/downloads/jiit-toppers-connect.zip';

let way: ConnectWay | null = null;
const unknown = connectWay();
const thisDevice = () => (way ??= connectWay({
  userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints, brave: 'brave' in navigator,
}, STORES));
const never = () => () => {};

/**
 * Connecting My JIIT. The JIIT student portal signs students in with Google
 * only, and that sign-in belongs to JIIT's own site. So the student signs in
 * there as usual, and either the Connect add-on brings that session here, or
 * they import a page they copied. This device gets the one way that suits it;
 * the rest is one quiet link away.
 */
export function PortalConnect() {
  const hasAddon = useConnectAddon();
  const device = useSyncExternalStore(never, thisDevice, () => unknown);
  const [stayConnected, setStayConnected] = useState(stayConnectedPreference);
  const addon = hasAddon || device.way === 'addon';

  return (
    <div className="portal-connect">
      <section className="card stack portal-connect-form" aria-labelledby="portal-connect-title">
        <div>
          <h2 id="portal-connect-title" className="h4">{addon ? 'Connect with your JIIT Google sign-in' : 'Bring a page from the JIIT portal'}</h2>
          <p className="small muted">{hasAddon
            ? 'Sign in on JIIT’s own portal with your college Google account. You come straight back here, connected.'
            : addon
              ? 'Add the Connect add-on once. After that you only sign in on JIIT’s own portal, and My JIIT connects by itself.'
              : 'Copy a page you are looking at on the portal and paste it here. My JIIT turns it into your attendance, marks, results or datesheet.'}</p>
        </div>
        {hasAddon ? <AddonConnect stay={stayConnected} /> : addon ? <AddonSetup device={device} /> : <><ComputerNote /><PortalImport /></>}
        {addon && (
          <label className="check">
            <input type="checkbox" checked={stayConnected} onChange={e => { setStayConnected(e.target.checked); setStayConnectedPreference(e.target.checked); }} />
            <span>Stay connected on this device: sync until JIIT ends the session, and again each time you sign in to the JIIT portal</span>
          </label>
        )}
        <OtherWays addon={addon} device={device} />
      </section>

      <aside className="portal-trust stack" aria-label="How this works">
        <h3 className="h4 row"><ShieldCheck size={18} aria-hidden="true" /> How this works</h3>
        <ol className="portal-steps">
          <li><strong>You sign in to JIIT, not to us.</strong> Google sign-in happens on JIIT’s own portal. This site never sees your Google account or any password.</li>
          {addon ? (
            <>
              <li><strong>The add-on only carries your session.</strong> After you press Connect, it takes the session the portal just gave you to this page. It sends nothing anywhere else.</li>
              <li><strong>Your session stays in this browser.</strong> Requests to the portal pass through this site because the portal blocks other websites, but the session is never stored on our servers. Disconnect or sign out and it is forgotten at once.</li>
            </>
          ) : (
            <>
              <li><strong>What you paste is read on this device.</strong> The text or PDF is not uploaded. You check every row before it is saved.</li>
              <li><strong>It is a copy, not a live link.</strong> Imported data shows the day you imported it. Import again when the portal changes.</li>
            </>
          )}
          <li><strong>Your results follow your account.</strong> When you are signed in to JIIT Toppers, your attendance, datesheet, marks and results are saved to your account so they show on your other devices too.</li>
          <li><strong>Read-only.</strong> My JIIT cannot change anything on the portal.</li>
        </ol>
        <p className="tiny muted">JIIT Toppers is an independent student project and is not affiliated with JIIT. Every calculator on this site also works with numbers you type in.</p>
      </aside>
    </div>
  );
}

/** With the add-on installed: one button, then the student signs in on JIIT's portal. */
function AddonConnect({ stay }: { stay: boolean }) {
  const [waiting, setWaiting] = useState(false);
  return (
    <div className="stack stack-sm" style={{ justifyItems: 'start' }}>
      <button type="button" className="btn btn-brand" onClick={() => { setWaiting(true); connectWithAddon(stay); }}>
        <Link2 size={16} aria-hidden="true" /> {waiting ? 'Open the JIIT portal again' : 'Connect with JIIT'}
      </button>
      <p className="small muted row" role="status" style={{ gap: 6, margin: 0 }}>
        {waiting && <><span className="btn-spinner" aria-hidden="true" /> Waiting for you to sign in on the JIIT portal.</>}
      </p>
    </div>
  );
}

const EXTENSION_PAGES = { chrome: 'chrome://extensions', edge: 'edge://extensions', brave: 'brave://extensions' };

function AddonSetup({ device }: { device: ConnectWay }) {
  if (device.store) {
    return (
      <div className="stack stack-sm" style={{ justifyItems: 'start' }}>
        <a className="btn btn-brand" href={device.store} target="_blank" rel="noopener noreferrer"><Puzzle size={16} aria-hidden="true" /> Get the Connect add-on</a>
        <p className="small muted" style={{ margin: 0 }}>Then come back and reload this page.</p>
      </div>
    );
  }
  const download = <a className="btn btn-sm btn-brand" href={ADDON_ZIP} download><Download size={14} aria-hidden="true" /> Download the add-on</a>;
  if (device.browser === 'firefox') {
    return (
      <ol className="portal-handoff-steps" aria-label="Set up the Connect add-on">
        <li><strong>Download it.</strong>{download}</li>
        <li><span>Open <code>about:debugging#/runtime/this-firefox</code> in a new tab.</span></li>
        <li><span>Choose <strong>Load Temporary Add-on</strong>, pick the file you downloaded, then reload this page.</span><span className="small muted">Firefox keeps it until you close the browser. It will stay for good once it is in Firefox’s store.</span></li>
      </ol>
    );
  }
  return (
    <ol className="portal-handoff-steps" aria-label="Set up the Connect add-on">
      <li><strong>Download it</strong>{download}<span className="small muted">Unzip it into a folder you will keep.</span></li>
      <li><span>Open <code>{EXTENSION_PAGES[device.browser as keyof typeof EXTENSION_PAGES] ?? EXTENSION_PAGES.chrome}</code> in a new tab and turn on <strong>Developer mode</strong>.</span></li>
      <li><span>Choose <strong>Load unpacked</strong>, pick that folder, then reload this page.</span></li>
    </ol>
  );
}

/** The easiest way for phones that take no add-ons: the data follows the account. */
function ComputerNote() {
  return (
    <div className="notice">
      <MonitorSmartphone size={16} aria-hidden="true" />
      <div><strong>Have a computer?</strong> Connect there once while signed in to JIIT Toppers. Your attendance, datesheet, marks and results then show here too, and there is nothing to copy.</div>
    </div>
  );
}

function OtherWays({ addon, device }: { addon: boolean; device: ConnectWay }) {
  if (!addon && device.device === 'iphone') return null;
  // Firefox for Android installs add-ons only from its store.
  if (!addon && device.device !== 'desktop' && !(device.device === 'android' && device.store)) return null;
  return (
    <details className="portal-other-ways">
      <summary>Other ways to connect</summary>
      <div className="stack">
        {addon ? <PortalImport />
          : device.device === 'android'
            ? <p className="small">Firefox for Android can connect by itself. Open this page in Firefox and <a href={device.store!} target="_blank" rel="noopener noreferrer">get the Connect add-on</a>.</p>
            : <p className="small">Chrome, Edge, Brave and Firefox on a computer can connect by themselves with the Connect add-on. Open this page in one of them to set it up.</p>}
      </div>
    </details>
  );
}
