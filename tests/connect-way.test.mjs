import test from 'node:test';
import assert from 'node:assert/strict';
import { addonStores, connectWay } from '../lib/portal/connect-way.mjs';

const UA = {
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  firefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1',
};
const way = (device, stores) => { const { device: kind, browser, way: choice } = connectWay(device, stores); return `${kind} ${browser} ${choice}`; };

test('computers that take the add-on are offered it', () => {
  assert.equal(way({ userAgent: UA.chrome }), 'desktop chrome addon');
  assert.equal(way({ userAgent: UA.chrome, brave: true }), 'desktop brave addon');
  assert.equal(way({ userAgent: UA.edge }), 'desktop edge addon');
  assert.equal(way({ userAgent: UA.firefox }), 'desktop firefox addon');
  assert.equal(way({ userAgent: UA.safari, platform: 'MacIntel' }), 'desktop other import');
});

test('phones import, unless Firefox for Android can get the add-on from its store', () => {
  assert.equal(way({ userAgent: UA.android }), 'android chrome import');
  assert.equal(way({ userAgent: UA.androidFirefox }), 'android firefox import');
  const stores = addonStores({ firefox: 'https://addons.mozilla.org/firefox/addon/x/' });
  assert.equal(way({ userAgent: UA.androidFirefox }, stores), 'android firefox addon');
  assert.equal(way({ userAgent: UA.iphone }, stores), 'iphone other import');
  assert.equal(way({ userAgent: UA.safari, platform: 'MacIntel', maxTouchPoints: 5 }), 'iphone other import', 'an iPad says it is a Mac');
  assert.equal(way(), 'desktop other import');
});

test('each browser gets its own store, and Edge can use Chrome’s', () => {
  const stores = addonStores({ chrome: 'https://chromewebstore.google.com/detail/x', firefox: 'https://addons.mozilla.org/firefox/addon/x/' });
  assert.equal(connectWay({ userAgent: UA.edge }, stores).store, stores.chrome);
  assert.equal(connectWay({ userAgent: UA.firefox }, stores).store, stores.firefox);
  assert.equal(connectWay({ userAgent: UA.firefox }, { chrome: stores.chrome }).store, null);
  assert.deepEqual(addonStores({ any: 'https://microsoftedge.microsoft.com/addons/detail/x' }), { edge: 'https://microsoftedge.microsoft.com/addons/detail/x' });
  assert.deepEqual(addonStores({ any: 'javascript:alert(1)', chrome: '', edge: undefined }), {});
});
