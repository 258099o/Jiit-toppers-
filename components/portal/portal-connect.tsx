'use client';

import { useEffect, useRef, useState } from 'react';
import { Bookmark, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { setStayConnectedPreference, stayConnectedPreference } from '@/lib/client/portal-store';
import { PORTAL_HOME_URL, bookmarkletFor } from '@/lib/portal/handoff.mjs';

/**
 * Connecting My JIIT. The JIIT student portal signs students in with Google
 * only, and that sign-in belongs to JIIT's own site. So the student signs in
 * there as usual, then taps the "Send to JIIT Toppers" bookmark, which opens
 * My JIIT with the session they just started. No password or captcha passes
 * through this site.
 */
export function PortalConnect() {
  const toast = useToast();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [code, setCode] = useState('');
  const [stayConnected, setStayConnected] = useState(true);

  useEffect(() => {
    const bookmarklet = bookmarkletFor(window.location.origin);
    // React refuses javascript: links in JSX, so the bookmark link is set directly.
    linkRef.current?.setAttribute('href', bookmarklet);
    void Promise.resolve().then(() => { setCode(bookmarklet); setStayConnected(stayConnectedPreference()); });
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Bookmark code copied', 'Add a bookmark, then paste this as its address (URL).');
    } catch {
      toast.error('Could not copy', 'Select the code below and copy it yourself.');
    }
  };

  return (
    <div className="portal-connect">
      <section className="card stack portal-connect-form" aria-labelledby="portal-connect-title">
        <div>
          <h2 id="portal-connect-title" className="h4">Connect with your JIIT Google sign-in</h2>
          <p className="small muted">JIIT’s portal now signs you in with your college Google account. Sign in there as you normally do, then send that session here in one tap.</p>
        </div>
        <ol className="portal-handoff-steps">
          <li>
            <strong>Add the “Send to JIIT Toppers” bookmark</strong> (once per device).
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
        <label className="check">
          <input type="checkbox" checked={stayConnected} onChange={e => { setStayConnected(e.target.checked); setStayConnectedPreference(e.target.checked); }} />
          <span>Stay connected on this device and sync automatically until JIIT ends the session</span>
        </label>
      </section>

      <aside className="portal-trust stack" aria-label="How this works">
        <h3 className="h5 row"><ShieldCheck size={18} aria-hidden="true" /> How this works</h3>
        <ol className="portal-steps">
          <li><strong>You sign in to JIIT, not to us.</strong> Google sign-in happens on JIIT’s own portal. This site never sees your Google account or any password.</li>
          <li><strong>The bookmark only copies your session.</strong> It reads the session the portal just gave you and opens My JIIT with it in the link’s #part, which browsers never send to servers.</li>
          <li><strong>Your data stays in this browser.</strong> Requests to the portal pass through this site because the portal blocks other websites, but nothing is stored on our servers. Disconnect forgets the session at once.</li>
          <li><strong>Read-only.</strong> My JIIT can only read attendance, exam schedules and results. It cannot change anything on the portal.</li>
        </ol>
        <p className="tiny muted">JIIT Toppers is an independent student project and is not affiliated with JIIT. Every calculator on this site also works with numbers you type in.</p>
      </aside>
    </div>
  );
}
