/** localStorage key holding the explicit theme choice ("light" | "dark"); absent = follow the system. */
export const THEME_KEY = "wisp-theme";

/**
 * Inline script for <head>: applies the saved (or system) theme before the
 * first paint so there is no light/dark flash on load.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;
