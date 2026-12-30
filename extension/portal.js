/**
 * Runs on JIIT's own portal. Once the student has signed in there, and only
 * if they asked My JIIT to connect, it reads the session the portal keeps in
 * this tab and gives it to the add-on. It never sees Google or a password,
 * never clicks or changes anything on the portal, and sends nothing itself.
 */
(() => {
  if (location.port !== '6011') return;

  const text = key => sessionStorage.getItem(key);

  /** The session in the form My JIIT checks (parseHandoff in lib/portal/handoff.mjs). */
  function readSession() {
    const data = {
      v: 1,
      token: text('Token'),
      clientId: text('clientid'),
      memberId: text('userid') || text('memberid'),
      memberType: text('membertype'),
      name: text('name'),
      enrollmentNo: text('enrollmentno'),
      instituteId: text('instituteid'),
      instituteLabel: text('institutename'),
      username: text('Username'),
      tokenDate: text('tokendate'),
    };
    // The portal fills these in one after another while it signs the student in.
    if (![data.token, data.clientId, data.memberId, data.memberType, data.instituteId].every(Boolean)) return null;
    let binary = '';
    for (const byte of new TextEncoder().encode(JSON.stringify(data))) binary += String.fromCharCode(byte);
    return `#jiit=${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  }

  // The sign-in already dealt with, so each one is asked about once.
  let done = null;
  let busy = false;

  async function look() {
    const token = text('Token');
    if (busy || !token || token === done) return;
    busy = true;
    try {
      const answer = await chrome.runtime.sendMessage({ type: 'portal-ready' });
      if (!answer?.wanted) { done = token; return; }
      const handoff = readSession();
      if (!handoff) return;
      await chrome.runtime.sendMessage({ type: 'portal-session', handoff });
      done = token;
    } catch {
      // The add-on was updated or removed while this tab was open.
      clearInterval(timer);
    } finally {
      busy = false;
    }
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message?.type !== 'look-again') return;
    done = null;
    void look();
  });

  // The portal is a single page, so signing in does not reload it.
  const timer = setInterval(look, 1500);
  void look();
})();
