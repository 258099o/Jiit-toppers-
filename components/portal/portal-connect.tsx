'use client';

import { useEffect, useRef, useState } from 'react';
import { Bookmark, Copy, Download, ExternalLink, Link2, Puzzle, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { connectWithAddon, useConnectAddon } from '@/lib/client/connect-addon';
import { setStayConnectedPreference, stayConnectedPreference } from '@/lib/client/portal-store';
import { PORTAL_HOME_URL, bookmarkletFor } from '@/lib/portal/handoff.mjs';

/** The add-on's store page once it is published; until then it is installed from this site's own copy. */
const ADDON_STORE_URL = process.env.NEXT_PUBLIC_CONNECT_ADDON_URL?.trim() || null;
const ADDON_ZIP = '/downloads/jiit-toppers-connect.zip';

/**
 * Connecting My JIIT. The JIIT student portal signs students in with Google
 * only, and that sign-in belongs to JIIT's own site. So the student signs in
 * there as usual and the session they just started is brought here: by the
 * Connect add-on on its own, or by a bookmark where there is no add-on. No
 * password or captcha passes through this site.
 */
export function PortalConnect() {
  const hasAddon = useConnectAddon();
  const [stayConnected, setStayConnected] = useState(true);

  useEffect(() => { void Promise.resolve().then(() => setStayConnected(stayConnectedPreference())); }, []);

  return (
    <div className="portal-connect">
      <section className="card stack portal-connect-form" aria-labelledby="portal-connect-title">
        <div>
          <h2 id="portal-connect-title" className="h4">Connect with your JIIT Google sign-in</h2>
          <p className="small muted">{hasAddon
            ? 'Sign in on JIIT’s own portal with your college Google account. You come straight back here, connected.'
            : 'JIIT’s portal signs you in with your college Google account. Sign in there as you normally do, then bring that session here.'}</p>
        </div>
        {hasAddon ? <AddonConnect stay={stayConnected} /> : <><AddonSetup /><BookmarkConnect /></>}
        <label className="check">
          <input type="checkbox" checked={stayConnected} onChange={e => { setStayConnected(e.target.checked); setStayConnectedPreference(e.target.checked); }} />
          <span>Stay connected on this device and sync automatically until JIIT ends the session{hasAddon && ', and again each time you sign in to the JIIT portal'}</span>
        </label>
      </section>

      <aside className="portal-trust stack" aria-label="How this works">
        <h3 className="h4 row"><ShieldCheck size={18} aria-hidden="true" /> How this works</h3>
        <ol className="portal-steps">
          <li><strong>You sign in to JIIT, not to us.</strong> Google sign-in happens on JIIT’s own portal. This site never sees your Google account or any password.</li>
          {hasAddon
            ? <li><strong>The add-on only carries your session.</strong> After you press Connect, it takes the session the portal just gave you to this page. It sends nothing anywhere else.</li>
            : <li><strong>The bookmark only copies your session.</strong> It reads the session the portal just gave you and opens My JIIT with it in the link’s #part, which browsers never send to servers.</li>}
          <li><strong>Your session stays in this browser.</strong> Requests to the portal pass through this site because the portal blocks other websites, but the session is never stored on our servers. Disconnect or sign out and it is forgotten at once.</li>
          <li><strong>Your results follow your account.</strong> When you are signed in to JIIT Toppers, your attendance, datesheet, marks and results are saved to your account so they show on your phone too.</li>
          <li><strong>Read-only.</strong> My JIIT can only read from the portal. It cannot change anything there.</li>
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

/** Computers only: phones' usual browsers take no add-ons, but signed-in students see the same data there. */
function AddonSetup() {
  return (
    <>
      <div className="notice portal-addon-offer">
        <Puzzle size={16} aria-hidden="true" />
        <div className="stack stack-sm" style={{ flex: 1, minWidth: 0 }}>
          <strong>Connect without a bookmark</strong>
          {ADDON_STORE_URL ? (
            <>
              <span className="small">Add the Connect add-on once. After that you only sign in to JIIT, and My JIIT connects by itself.</span>
              <a className="btn btn-sm btn-brand" href={ADDON_STORE_URL} target="_blank" rel="noopener noreferrer"><Puzzle size={14} aria-hidden="true" /> Get the add-on</a>
            </>
          ) : (
            <details>
              <summary className="small">Set up the Connect add-on in Chrome, Edge or Brave</summary>
              <ol className="portal-handoff-steps small">
                <li><a className="btn btn-sm" href={ADDON_ZIP} download><Download size={14} aria-hidden="true" /> Download the add-on</a> <span>Unzip it into a folder you will keep.</span></li>
                <li><span>Open <code>chrome://extensions</code> (in Edge, <code>edge://extensions</code>) and turn on Developer mode.</span></li>
                <li><span>Choose “Load unpacked” and pick that folder, then reload this page.</span></li>
              </ol>
            </details>
          )}
        </div>
      </div>
      <p className="small muted portal-phone-note">Easiest on a phone: connect once on a computer while signed in to JIIT Toppers. Your attendance, datesheet, marks and results then show here too.</p>
    </>
  );
}

function BookmarkConnect() {
  const toast = useToast();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    const bookmarklet = bookmarkletFor(window.location.origin);
    // React refuses javascript: links in JSX, so the bookmark link is set directly.
    linkRef.current?.setAttribute('href', bookmarklet);
    void Promise.resolve().then(() => setCode(bookmarklet));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Bookmark code copied', 'Add a bookmark, then paste this as its address (URL).');
    } catch {
      toast.error('Could not copy', 'Allow clipboard access for this site, then try again.');
    }
  };

  return (
    <ol className="portal-handoff-steps" aria-label="Connect with a bookmark">
      <li>
        <span><strong>Add the “Send to JIIT Toppers” bookmark</strong> (once per device).</span>
        <span className="small muted">On a computer, drag this button to your bookmarks bar. On a phone, copy the code, add any bookmark, and paste the code as its address.</span>
        <div className="row" style={{ gap: 8 }}>
          <a ref={linkRef} className="btn btn-sm btn-brand portal-bookmarklet" draggable onClick={event => { event.preventDefault(); toast.info('Drag it, don’t click it', 'Drag this button to your bookmarks bar, or use Copy code.'); }}>
            <Bookmark size={14} aria-hidden="true" /> Send to JIIT Toppers
          </a>
          <button type="button" className="btn btn-sm btn-ghost" onClick={copy} disabled={!code}><Copy size={14} aria-hidden="true" /> Copy code</button>
        </div>
      </li>
      <li>
        <strong>Open the JIIT portal and sign in with Google.</strong>
        <a className="btn btn-sm" href={PORTAL_HOME_URL} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> Open JIIT portal</a>
      </li>
      <li>
        <strong>On the portal, tap the bookmark.</strong>
        <span className="small muted">My JIIT opens with your attendance, results and datesheet.</span>
      </li>
    </ol>
  );
}
