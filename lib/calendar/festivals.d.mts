export type FestivalLook =
  | 'diwali' | 'holi' | 'tricolour' | 'lights' | 'eid'
  | 'snow' | 'newyear' | 'bonfire' | 'kites' | 'petals' | 'diyas' | 'confetti' | 'gurpurab';
export type Festival = { key: string; name: string; look: FestivalLook; from: string; to: string; greeting: string; wish?: string };
/** 'auto', 'none', or the key of a festival being previewed on `previewDay` (India date). */
export type FestivalChoice = { festival: string; previewDay?: string | null };
export declare const DATED_FESTIVALS: Festival[];
export declare const ANNUAL_FESTIVALS: Festival[];
export declare const FESTIVAL_LOOKS: readonly FestivalLook[];
export declare function festivalOn(ymd: string): Festival | null;
/** The big festival the site is dressed up early for on `ymd`, or null. */
export declare function comingFestival(ymd: string): { festival: Festival; date: string } | null;
export declare function festivalsToPreview(): Festival[];
export declare function previewedFestival(prefs: FestivalChoice | null | undefined, ymd: string): Festival | null;
export declare function activeFestival(prefs: FestivalChoice | null | undefined, ymd: string): Festival | null;
export declare function istYmd(ms?: number): string;
export declare function nextFestival(ymd: string): { festival: Festival; date: string } | null;
export declare function festivalWish(festival: Pick<Festival, 'name' | 'look' | 'greeting' | 'wish'>, firstName?: string | null): { title: string; body: string };
