export type ThemePreference = 'auto' | 'light' | 'dark' | 'system';
export declare const THEME_STORAGE_KEY: string;
export declare const THEME_PREFERENCES: readonly ThemePreference[];
export declare function isNightAtJiit(ms?: number): boolean;
export declare const themeInitScript: string;
