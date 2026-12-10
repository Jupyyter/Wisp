/** localStorage key holding the theme ("light" | "dark"). */
export const THEME_KEY = "wisp-theme";

/**
 * Inline script for <head>: applies the saved theme before the first paint so
 * there is no light/dark flash on load. On a first visit there is nothing saved
 * yet: the device's preference picks the starting theme and is saved, so from
 * then on the site only changes theme when the visitor changes it.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";localStorage.setItem("${THEME_KEY}",t)}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
