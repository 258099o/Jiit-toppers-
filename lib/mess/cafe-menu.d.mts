export interface CafeItem {
  name: string;
  price: string;
  numericPrice: number | null;
}

export interface CafeSection {
  id: string;
  number: string;
  title: string;
  items: CafeItem[];
}

export interface CafeMeta {
  title: string;
  subtitle: string;
  hours: string;
  badges: Array<{ label: string; value: string }>;
}

export declare const CAFE_META: CafeMeta;
export declare const CAFE_MENU_SECTIONS: CafeSection[];

export declare function filterCafeMenu(
  sections: CafeSection[],
  options?: { query?: string; categoryId?: string; under50?: boolean },
): CafeSection[];
