/**
 * Widget styles (scoped to the Shadow DOM). Colours are variables so the dark
 * theme is one class away. --wisp-accent is the bot's own colour (Settings →
 * Accent color) and paints the launcher, the header and the visitor's bubbles;
 * a person from the team always speaks in ember, as in the dashboard.
 */
export const WIDGET_CSS = `
:host {
  --wisp-accent: #6d5dfc;
  --w-bg: #ffffff; --w-bg-2: #f8f7fe; --w-line: #e6e1f5; --w-fg: #1d1547; --w-muted: #6b6394;
  --w-bubble: #f0edfb; --w-code: rgba(29,21,71,.08);
  --w-agent-bg: #ffe9e0; --w-agent-fg: #a3360e;
  --w-sys-bg: #ffe9e0; --w-sys-fg: #a3360e;
  --w-shadow: 0 28px 70px -24px rgba(21,15,61,.5), 0 0 0 1px rgba(21,15,61,.08);
}
:host(.wisp-dark) {
  --w-bg: #1d1746; --w-bg-2: #16113a; --w-line: #2d2661; --w-fg: #f1eeff; --w-muted: #a199cc;
  --w-bubble: #261f55; --w-code: rgba(255,255,255,.12);
  --w-agent-bg: rgba(255,138,99,.16); --w-agent-fg: #ffb9a0;
  --w-sys-bg: rgba(255,138,99,.16); --w-sys-fg: #ffb9a0;
  --w-shadow: 0 28px 70px -20px rgba(0,0,0,.8), 0 0 0 1px rgba(214,204,255,.1);
}
* { box-sizing: border-box; }
.wisp-launcher {
  position: fixed; right: 20px; bottom: 20px; width: 56px; height: 56px; border: 0; border-radius: 999px;
  background: var(--wisp-accent); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 14px 34px -12px rgba(21,15,61,.6); transition: transform .15s ease;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
.wisp-launcher:hover { transform: translateY(-1px) scale(1.04); }
.wisp-launcher:focus-visible, .wisp-send:focus-visible, .wisp-close:focus-visible, .wisp-source:focus-visible { outline: 3px solid color-mix(in srgb, var(--wisp-accent) 45%, transparent); outline-offset: 2px; }
.wisp-panel {
  position: fixed; right: 20px; bottom: 88px; width: min(384px, calc(100vw - 32px)); height: min(610px, calc(100vh - 110px));
  display: flex; flex-direction: column; background: var(--w-bg); border-radius: 24px; overflow: hidden;
  box-shadow: var(--w-shadow);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14.5px; color: var(--w-fg);
  transform-origin: bottom right; animation: wisp-in .18s ease;
}
@keyframes wisp-in { from { opacity: 0; transform: translateY(8px) scale(.98);} to { opacity: 1; transform: none; } }
.wisp-hidden { display: none; }
.wisp-header { display: flex; align-items: center; gap: 12px; padding: 14px 14px 14px 16px; background: var(--wisp-accent); color: #fff; }
.wisp-avatar { width: 36px; height: 36px; border-radius: 999px; background: rgba(255,255,255,.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.wisp-title { flex: 1; min-width: 0; }
.wisp-name { font-weight: 600; font-size: 15px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wisp-status { font-size: 12px; opacity: .85; display: flex; align-items: center; gap: 6px; }
.wisp-handoff .wisp-status::before { content: ""; width: 7px; height: 7px; border-radius: 999px; background: #ffb195; }
.wisp-close { border: 0; background: transparent; color: #fff; cursor: pointer; width: 32px; height: 32px; border-radius: 999px; display: flex; align-items: center; justify-content: center; }
.wisp-close:hover { background: rgba(255,255,255,.16); }
.wisp-messages { flex: 1; overflow-y: auto; padding: 18px 14px; display: flex; flex-direction: column; gap: 12px; background: var(--w-bg); scrollbar-width: thin; }
.wisp-row { display: flex; flex-direction: column; align-items: flex-start; }
.wisp-user { align-items: flex-end; }
.wisp-system { align-items: stretch; }
.wisp-bubble { max-width: 88%; padding: 10px 14px; border-radius: 20px; border-bottom-left-radius: 7px; line-height: 1.5; background: var(--w-bubble); overflow-wrap: anywhere; }
.wisp-user .wisp-bubble { background: var(--wisp-accent); color: #fff; border-bottom-left-radius: 20px; border-bottom-right-radius: 7px; white-space: pre-wrap; }
.wisp-agent .wisp-bubble { background: var(--w-agent-bg); }
.wisp-agent-tag { font-size: 12px; color: var(--w-agent-fg); margin: 0 0 4px 6px; font-weight: 600; }
.wisp-system .wisp-bubble { max-width: none; background: var(--w-sys-bg); color: var(--w-sys-fg); font-size: 13px; border-radius: 14px; padding: 8px 14px; text-align: center; }
.wisp-bubble p { margin: 0 0 .5em; } .wisp-bubble p:last-child { margin: 0; }
.wisp-bubble ul { margin: .3em 0; padding-left: 18px; }
.wisp-bubble strong { font-weight: 650; }
.wisp-bubble code { background: var(--w-code); padding: 1px 5px; border-radius: 5px; font-size: .9em; }
.wisp-bubble .cite {
  display: inline-flex; align-items: center; justify-content: center; min-width: 1.5em; height: 1.5em; padding: 0 .3em; margin: 0 .12em;
  border: 1.5px solid currentColor; border-radius: 999px; color: var(--wisp-accent);
  font-size: .7em; font-weight: 650; line-height: 1; vertical-align: .16em;
}
.wisp-bubble .cite i { font-size: 0; }
:host(.wisp-dark) .wisp-bubble .cite, :host(.wisp-dark) .wisp-source-n { color: color-mix(in srgb, var(--wisp-accent) 55%, #fff); }
.wisp-sources { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 7px 0 0 6px; max-width: 88%; }
.wisp-source { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; padding: 0; margin: 0; font: inherit; font-size: 12.5px; color: var(--w-muted); cursor: pointer; border-radius: 999px; text-align: left; }
.wisp-source:hover, .wisp-source[aria-expanded="true"] { color: var(--w-fg); }
.wisp-source-n { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 4px; border: 1.5px solid currentColor; border-radius: 999px; color: var(--wisp-accent); font-size: 10px; font-weight: 650; line-height: 1; }
.wisp-source[aria-expanded="true"] .wisp-source-n { background: var(--wisp-accent); border-color: var(--wisp-accent); color: #fff; }
.wisp-source-name { max-width: 210px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wisp-quote { margin: 8px 0 0 6px; max-width: 88%; padding: 0 0 0 12px; border-left: 1.5px solid var(--wisp-accent); font-family: Georgia, "Times New Roman", serif; font-size: 13.5px; line-height: 1.55; color: var(--w-fg); overflow-wrap: anywhere; }
.wisp-typing { display: flex; gap: 4px; padding: 14px 16px; }
.wisp-typing span { width: 6px; height: 6px; border-radius: 999px; background: var(--w-muted); animation: wisp-blink 1.2s infinite ease-in-out; }
.wisp-typing span:nth-child(2) { animation-delay: .2s; } .wisp-typing span:nth-child(3) { animation-delay: .4s; }
@keyframes wisp-blink { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
.wisp-form { display: flex; align-items: flex-end; gap: 8px; padding: 12px; border-top: 1px solid var(--w-line); background: var(--w-bg); }
.wisp-input { flex: 1; resize: none; border: 1px solid var(--w-line); border-radius: 21px; padding: 10px 16px; font: inherit; line-height: 1.4; outline: none; max-height: 120px; background: var(--w-bg); color: var(--w-fg); }
.wisp-input::placeholder { color: var(--w-muted); opacity: .8; }
.wisp-input:focus { border-color: var(--wisp-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--wisp-accent) 22%, transparent); }
.wisp-send { width: 42px; height: 42px; border: 0; border-radius: 999px; background: var(--wisp-accent); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.wisp-send:hover { filter: brightness(1.08); }
.wisp-powered { text-align: center; font-size: 11px; color: var(--w-muted); padding: 0 0 9px; background: var(--w-bg); }
.wisp-powered a { color: inherit; text-decoration: none; font-weight: 600; }
@media (prefers-reduced-motion: reduce) { .wisp-panel, .wisp-typing span { animation: none; } .wisp-launcher { transition: none; } }
`;
