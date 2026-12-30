/**
 * The one way to connect that suits this device. The Connect add-on works in
 * desktop Chrome, Edge, Brave, Opera and Firefox, and in Firefox for Android,
 * which takes add-ons only from its store. Everything else imports.
 */
export function connectWay({ userAgent = '', platform = '', maxTouchPoints = 0, brave = false } = {}, stores = {}) {
  // An iPad asks for desktop pages as a Mac, but no Mac has a touch screen.
  const iphone = /iPhone|iPad|iPod/.test(userAgent) || (/^Mac/.test(platform) && maxTouchPoints > 1);
  if (iphone) return { device: 'iphone', browser: 'other', way: 'import', store: null };
  const android = /Android/.test(userAgent);
  const browser = /Firefox\//.test(userAgent) ? 'firefox'
    : /Edg(?:A)?\//.test(userAgent) ? 'edge'
    : brave ? 'brave'
    : /SamsungBrowser\/|; wv\)/.test(userAgent) ? 'other'
    : /Chrome\//.test(userAgent) ? 'chrome'
    : 'other';
  const store = browser === 'firefox' ? stores.firefox : browser === 'edge' ? stores.edge ?? stores.chrome : browser === 'other' ? null : stores.chrome;
  if (android) return { device: 'android', browser, way: browser === 'firefox' && store ? 'addon' : 'import', store: stores.firefox ?? null };
  if (/Mobile|CrOS.*Tablet/.test(userAgent)) return { device: 'phone', browser, way: 'import', store: null };
  return { device: 'desktop', browser, way: browser === 'other' ? 'import' : 'addon', store: store ?? null };
}

/** Where the add-on is published. `any` is the older single setting, sorted by whose store it points to. */
export function addonStores({ chrome, edge, firefox, any } = {}) {
  const address = value => {
    try { const url = new URL(String(value ?? '').trim()); return url.protocol === 'https:' ? url : null; } catch { return null; }
  };
  const stores = {};
  const older = address(any);
  if (older) stores[older.hostname === 'addons.mozilla.org' ? 'firefox' : older.hostname === 'microsoftedge.microsoft.com' ? 'edge' : 'chrome'] = older.href;
  for (const [name, value] of Object.entries({ chrome, edge, firefox })) if (address(value)) stores[name] = address(value).href;
  return stores;
}
