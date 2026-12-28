/**
 * Runs on JIIT Toppers. Passes three requests from the page to the add-on
 * (is it here, connect, forget) and hands the JIIT session to the page.
 */
(() => {
  const FROM_PAGE = 'jiit-toppers';
  const FROM_ADDON = 'jiit-toppers-connect';
  const REQUESTS = new Set(['hello', 'connect', 'forget']);

  const tell = message => window.postMessage({ source: FROM_ADDON, ...message }, location.origin);

  window.addEventListener('message', async event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const { source, type, stay } = event.data ?? {};
    if (source !== FROM_PAGE || !REQUESTS.has(type)) return;
    try {
      const answer = await chrome.runtime.sendMessage({ type, stay: stay === true });
      if (type === 'hello') tell({ type: 'ready' });
      if (answer?.handoff) tell({ type: 'session', handoff: answer.handoff });
    } catch {
      // The add-on was updated or removed while this tab was open.
      tell({ type: 'gone' });
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'session') return;
    tell({ type: 'session', handoff: message.handoff });
    respond({ received: true });
  });
})();
