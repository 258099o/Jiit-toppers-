/**
 * Inline, render-blocking: the starting screen plays once per browser
 * session. Later loads in the same session skip it before first paint.
 * Static and free of user input.
 */
export const introInitScript =
  `(function(){try{var s=window.sessionStorage;if(s.getItem('jt-intro'))document.documentElement.classList.add('intro-done');else s.setItem('jt-intro','1');}catch(e){document.documentElement.classList.add('intro-done');}})();`;
