export type AddonStores = { chrome?: string; edge?: string; firefox?: string };
export type ConnectWay = {
  device: 'desktop' | 'android' | 'iphone' | 'phone';
  browser: 'chrome' | 'edge' | 'brave' | 'firefox' | 'other';
  way: 'addon' | 'import';
  /** The add-on's page in this browser's store; on Android, always Firefox's. */
  store: string | null;
};
export declare function connectWay(device?: { userAgent?: string; platform?: string; maxTouchPoints?: number; brave?: boolean }, stores?: AddonStores): ConnectWay;
export declare function addonStores(urls?: { chrome?: string; edge?: string; firefox?: string; any?: string }): AddonStores;
