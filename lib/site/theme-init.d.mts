export type ThemePreference = 'light' | 'dark';
export declare const THEME_STORAGE_KEY: string;
export declare const THEME_PREFERENCES: readonly ThemePreference[];
export declare function normalizeTheme(value: unknown): ThemePreference;
export declare const themeInitScript: string;
