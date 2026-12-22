export const THEME_STORAGE_KEY = 'jt-theme';

/**
 * Inline, render-blocking script that applies the saved theme before first
 * paint so there is no light/dark flash. Static and free of user input.
 */
export const themeInitScript = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}')||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;
