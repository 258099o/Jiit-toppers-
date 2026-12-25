export declare const SITE_URL: string;
export declare const OG_IMAGE: { url: string; width: number; height: number; alt: string };
export declare const PUBLIC_PAGES: {
  path: string;
  title: string;
  summary: string;
  priority: number;
  changeFrequency: 'daily' | 'weekly' | 'monthly';
}[];
export declare function buildLlmsTxt(baseUrl?: string): string;
export declare function buildLlmsFullTxt(baseUrl?: string): string;
