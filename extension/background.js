/**
 * Carries a JIIT session from the portal tab to the JIIT Toppers tab of the
 * same browser, when the student has asked for it. The session is only ever
 * held in memory (storage.session), for the moments between the two tabs.
 * Nothing here talks to the network.
 */
const SITE = 'https://jiit-toppers.vercel.app';
const PORTAL = 'https://webportal.jiit.ac.in:6011';
const PORTAL_HOME = `${PORTAL}/studentportal/`;
const CONNECT_WINDOW_MS = 15 * 60 * 1000;
const HOLD_MS = 30 * 60 * 1000;

const memory = chrome.storage.session;
const settings = chrome.storage.local;

const originOf = sender => {
  try { return new URL(sender.url).origin; } catch { return null; }
};

async function state() {
  const [now, kept] = await Promise.all([
    memory.get({ askedUntil: 0, siteTab: null, portalTab: null, held: null }),
    settings.get({ auto: false }),
  ]);
  return { ...now, auto: kept.auto, asked: now.askedUntil > Date.now() };
}

/** Gives the session to an open JIIT Toppers tab. False when that tab is gone. */
async function deliver(tab, handoff) {
  if (tab === null) return false;
  try { return Boolean((await chrome.tabs.sendMessage(tab, { type: 'session', handoff }))?.received); } catch { return false; }
}

async function show(tab) {
  const { windowId } = await chrome.tabs.update(tab, { active: true });
  // Firefox for Android has no windows.
  await chrome.windows?.update(windowId, { focused: true });
}

async function openPortal(known) {
  if (known !== null) {
    try {
      await chrome.tabs.sendMessage(known, { type: 'look-again' });
      await show(known);
      return;
    } catch { /* that tab was closed or moved on */ }
  }
  await chrome.tabs.create({ url: PORTAL_HOME });
}

const fromSite = {
  /** A page of the site opened: it gets any session that is waiting for it. */
  async hello(message, tab) {
    const { held } = await state();
    await memory.set({ siteTab: tab, held: null });
    return held && Date.now() - held.at < HOLD_MS ? { handoff: held.handoff } : {};
  },
  async connect(message, tab) {
    const { portalTab } = await state();
    await settings.set({ auto: message.stay });
    await memory.set({ siteTab: tab, askedUntil: Date.now() + CONNECT_WINDOW_MS });
    await openPortal(portalTab);
    return {};
  },
  async forget() {
    await Promise.all([memory.set({ askedUntil: 0, held: null }), settings.set({ auto: false })]);
    return {};
  },
};

const fromPortal = {
  async 'portal-ready'(message, tab) {
    const { asked, auto } = await state();
    await memory.set({ portalTab: tab });
    return { wanted: asked || auto };
  },
  async 'portal-session'({ handoff }) {
    const { asked, auto, siteTab } = await state();
    if ((!asked && !auto) || typeof handoff !== 'string') return {};
    await memory.set({ askedUntil: 0 });
    const delivered = await deliver(siteTab, handoff);
    if (!delivered) await memory.set({ held: { handoff, at: Date.now() } });
    // Only a student who just pressed Connect is taken back; otherwise they stay on the portal.
    if (asked) {
      if (delivered) await show(siteTab);
      else await chrome.tabs.create({ url: `${SITE}/portal` });
    }
    return {};
  },
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const origin = originOf(sender);
  const handlers = origin === SITE ? fromSite : origin === PORTAL ? fromPortal : null;
  const type = message?.type;
  if (sender.id !== chrome.runtime.id || !sender.tab || !handlers || !Object.hasOwn(handlers, type)) return;
  handlers[type](message, sender.tab.id).then(respond, () => respond({}));
  return true;
});

chrome.action.onClicked.addListener(() => { void chrome.tabs.create({ url: `${SITE}/portal` }); });
