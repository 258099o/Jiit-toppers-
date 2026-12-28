export type CatalogueEntry = { id: string; title: string; subject: string; semester: number; category: string; driveUrl: string; uploaderName: string };
export const CATALOGUE_URL: string;
export function parseCatalogue(value: unknown): CatalogueEntry[];
export function loadCatalogue(fetcher?: typeof fetch): Promise<CatalogueEntry[]>;
