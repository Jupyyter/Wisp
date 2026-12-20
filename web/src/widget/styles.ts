/**
 * Widget styles (scoped to the Shadow DOM). Colours are variables so the dark
 * theme is one class away. --wisp-accent is the chatbot's own colour (its Widget
 * page) and paints the launcher, the header and the visitor's bubbles;
 * --wisp-on is the text on it and --wisp-ink the same colour made strong enough
 * for rings and lines on the panel. A person from the team always speaks in
 * yellow, as in the dashboard. The rest is neutral, so it sits well on any
 * website.
 */
export const WIDGET_CSS = `
:host {
  --wisp-accent: #2340e6; --wisp-on: #ffffff; --wisp-ink: var(--wisp-accent);
  --w-bg: #ffffff; --w-bg-2: #f2f2f5; --w-line: #dfdfe5; --w-field: #868693; --w-fg: #24242c; --w-muted: #5a5a66;
  --w-bubble: #f2f2f5; --w-code: rgba(19,19,24,.08);
  --w-agent-bg: #fff1c4; --w-agent-fg: #7d5200;
  --w-sys-bg: #fff1c4; --w-sys-fg: #6f4b00;
  --w-shadow: 0 24px 60px -20px rgba(19,19,24,.4), 0 0 0 1px rgba(19,19,24,.1);
}
:host(.wisp-pale) { --wisp-ink: color-mix(in srgb, var(--wisp-accent) 45%, #131318); }
:host(.wisp-dark) {
  --wisp-ink: color-mix(in srgb, var(--wisp-accent) 55%, #ffffff);
  --w-bg: #1f1f25; --w-bg-2: #131317; --w-line: #4a4a56; --w-field: #8e8e9c; --w-fg: #ffffff; --w-muted: #c2c2cc;
  --w-bubble: #40404c; --w-code: rgba(255,255,255,.17);
  --w-agent-bg: #5c470d; --w-agent-fg: #ffdf8c;
  --w-sys-bg: #5c470d; --w-sys-fg: #ffe39c;
  --w-shadow: 0 28px 70px -20px rgba(0,0,0,.85), 0 0 0 1px rgba(255,255,255,.3);
}
* { box-sizing: border-box; }
.wisp-launcher {
  position: fixed; right: 20px; bottom: 20px; width: 56px; height: 56px; border: 0; border-radius: 999px;
  background: var(--wisp-accent); color: var(--wisp-on); cursor: pointer; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 12px 30px -12px rgba(19,19,24,.6); transition: transform .15s ease;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
.wisp-launcher:hover { transform: translateY(-1px) scale(1.04); }
.wisp-launcher:focus-visible, .wisp-send:focus-visible, .wisp-close:focus-visible, .wisp-source:focus-visible { outline: 3px solid color-mix(in srgb, var(--wisp-ink) 60%, transparent); outline-offset: 2px; }
.wisp-panel {
  position: fixed; right: 20px; bottom: 88px; width: min(384px, calc(100vw - 32px)); height: min(610px, calc(100vh - 110px));
  display: flex; flex-direction: column; background: var(--w-bg); border-radius: 20px; overflow: hidden;
  box-shadow: var(--w-shadow);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14.5px; color: var(--w-fg);
  transform-origin: bottom right; animation: wisp-in .18s ease;
}
@keyframes wisp-in { from { opacity: 0; transform: translateY(8px) scale(.98);} to { opacity: 1; transform: none; } }
.wisp-hidden { display: none; }
.wisp-header { display: flex; align-items: center; gap: 12px; padding: 14px 14px 14px 16px; background: var(--wisp-accent); color: var(--wisp-on); }
.wisp-avatar { width: 40px; height: 40px; border-radius: 28%; overflow: hidden; flex-shrink: 0; background: color-mix(in srgb, currentColor 18%, transparent); }
.wisp-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.wisp-title { flex: 1; min-width: 0; }
.wisp-name { font-weight: 600; font-size: 15px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wisp-status { font-size: 12.5px; display: flex; align-items: center; gap: 6px; }
.wisp-handoff .wisp-status::before { content: ""; width: 7px; height: 7px; border-radius: 999px; background: #ffd04a; }
:host(.wisp-pale) .wisp-handoff .wisp-status::before { background: #7d5200; }
.wisp-close { border: 0; background: transparent; color: inherit; cursor: pointer; width: 32px; height: 32px; border-radius: 999px; display: flex; align-items: center; justify-content: center; }
.wisp-close:hover { background: color-mix(in srgb, currentColor 16%, transparent); }
.wisp-messages { flex: 1; overflow-y: auto; padding: 18px 14px; display: flex; flex-direction: column; gap: 12px; background: var(--w-bg); scrollbar-width: thin; }
.wisp-row { display: flex; flex-direction: column; align-items: flex-start; }
.wisp-user { align-items: flex-end; }
.wisp-system { align-items: stretch; }
.wisp-bubble { max-width: 88%; padding: 10px 14px; border-radius: 18px; border-bottom-left-radius: 6px; line-height: 1.5; background: var(--w-bubble); overflow-wrap: anywhere; }
.wisp-user .wisp-bubble { background: var(--wisp-accent); color: var(--wisp-on); border-bottom-left-radius: 18px; border-bottom-right-radius: 6px; white-space: pre-wrap; }
.wisp-agent .wisp-bubble { background: var(--w-agent-bg); }
.wisp-agent-tag { font-size: 12px; color: var(--w-agent-fg); margin: 0 0 4px 6px; font-weight: 600; }
.wisp-system .wisp-bubble { max-width: none; background: var(--w-sys-bg); color: var(--w-sys-fg); font-size: 13px; border-radius: 14px; padding: 8px 14px; text-align: center; }
.wisp-bubble p { margin: 0 0 .5em; } .wisp-bubble p:last-child { margin: 0; }
.wisp-bubble ul { margin: .3em 0; padding-left: 18px; }
.wisp-bubble strong { font-weight: 650; }
.wisp-bubble code { background: var(--w-code); padding: 1px 5px; border-radius: 5px; font-size: .9em; }
.wisp-bubble .cite {
  display: inline-flex; align-items: center; justify-content: center; min-width: 1.5em; height: 1.5em; padding: 0 .3em; margin: 0 .12em;
  border: 1.5px solid currentColor; border-radius: 999px; color: var(--wisp-ink);
  font-size: .7em; font-weight: 650; line-height: 1; vertical-align: .16em;
}
.wisp-bubble .cite i { font-size: 0; }
.wisp-bubble .cites { white-space: nowrap; }
.wisp-sources { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 7px 0 0 6px; max-width: 88%; }
.wisp-source { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; padding: 0; margin: 0; font: inherit; font-size: 12.5px; color: var(--w-muted); cursor: pointer; border-radius: 999px; text-align: left; }
.wisp-source:hover, .wisp-source[aria-expanded="true"] { color: var(--w-fg); }
.wisp-source-n { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 4px; border: 1.5px solid currentColor; border-radius: 999px; color: var(--wisp-ink); font-size: 10px; font-weight: 650; line-height: 1; }
.wisp-source[aria-expanded="true"] .wisp-source-n { background: var(--wisp-ink); border-color: var(--wisp-ink); color: var(--w-bg); }
.wisp-source-name { max-width: 210px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wisp-quote { scroll-margin-bottom: 18px; margin: 8px 0 0 6px; max-width: 88%; padding: 0 0 0 12px; border-left: 2px solid var(--wisp-ink); font-family: Georgia, "Times New Roman", serif; font-size: 13.5px; line-height: 1.55; color: var(--w-fg); overflow-wrap: anywhere; }
.wisp-typing { display: flex; gap: 4px; padding: 14px 16px; }
.wisp-typing span { width: 6px; height: 6px; border-radius: 999px; background: var(--w-muted); animation: wisp-blink 1.2s infinite ease-in-out; }
.wisp-typing span:nth-child(2) { animation-delay: .2s; } .wisp-typing span:nth-child(3) { animation-delay: .4s; }
@keyframes wisp-blink { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
.wisp-form { display: flex; align-items: flex-end; gap: 8px; padding: 12px; border-top: 1px solid var(--w-line); background: var(--w-bg); }
.wisp-input { flex: 1; resize: none; border: 1px solid var(--w-field); border-radius: 21px; padding: 10px 16px; font: inherit; line-height: 1.4; outline: none; max-height: 120px; background: var(--w-bg); color: var(--w-fg); }
.wisp-input::placeholder { color: var(--w-muted); opacity: 1; }
.wisp-input:focus { border-color: var(--wisp-ink); box-shadow: 0 0 0 4px color-mix(in srgb, var(--wisp-ink) 22%, transparent); }
.wisp-send { width: 42px; height: 42px; border: 0; border-radius: 999px; background: var(--wisp-accent); color: var(--wisp-on); cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.wisp-send:hover { filter: brightness(1.08); }
.wisp-powered { text-align: center; font-size: 11px; color: var(--w-muted); padding: 0 0 9px; background: var(--w-bg); }
.wisp-powered a { color: inherit; text-decoration: none; font-weight: 600; }
@media (prefers-reduced-motion: reduce) { .wisp-panel, .wisp-typing span { animation: none; } .wisp-launcher { transition: none; } }
`;
