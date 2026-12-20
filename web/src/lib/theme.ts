/** localStorage key holding the theme ("light" | "dark"). */
export const THEME_KEY = "wisp-theme";

/** localStorage key holding the address and the colour of the chatbot opened last, as "slug #rrggbb". */
export const PAINT_KEY = "wisp-paint";

/**
 * Inline script for <head>, so that the first thing on screen is already right:
 *
 *   the theme  On a first visit there is nothing saved yet: the device's
 *              preference picks the starting theme and is saved, so from then
 *              on the site only changes theme when the visitor changes it.
 *   the paint  A chatbot's pages are painted in its colour. The server sends
 *              the colour a moment after the page begins, with the menu.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";localStorage.setItem("${THEME_KEY}",t)}d.setAttribute("data-theme",t);var p=(localStorage.getItem("${PAINT_KEY}")||"").split(" ");if(p[0]&&location.pathname.indexOf("/app/"+p[0]+"/")===0&&/^#[0-9a-f]{6}$/i.test(p[1]))d.style.setProperty("--paint",p[1])}catch(e){}})()`;
