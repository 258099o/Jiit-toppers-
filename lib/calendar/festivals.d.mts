export type FestivalLook = 'diwali' | 'holi' | 'tricolour' | 'lights' | 'eid';
export type Festival = { key: string; name: string; look: FestivalLook; from: string; to: string; greeting: string };
export declare const DATED_FESTIVALS: Festival[];
export declare const ANNUAL_FESTIVALS: Festival[];
export declare const FESTIVAL_LOOKS: readonly FestivalLook[];
export declare function festivalOn(ymd: string): Festival | null;
export declare function istYmd(ms?: number): string;
export declare function nextFestival(ymd: string): { festival: Festival; date: string } | null;
export declare function festivalWish(festival: Pick<Festival, 'name' | 'look' | 'greeting'>, firstName?: string | null): { title: string; body: string };
