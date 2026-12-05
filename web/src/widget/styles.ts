/** Widget styles (scoped to the Shadow DOM). Colours are variables so the dark theme is one class away. */
export const WIDGET_CSS = `
:host {
  --wisp-accent: #6d5dfc;
  --w-bg: #ffffff; --w-bg-2: #f7f7f9; --w-line: #e4e4ea; --w-fg: #17171c; --w-muted: #8a8a99;
  --w-bubble: #ffffff; --w-code: rgba(0,0,0,.06);
  --w-agent-bg: #e8f8f1; --w-agent-line: #a9e6cd; --w-agent-fg: #04724f;
  --w-sys-bg: #fff6e0; --w-sys-line: #f6d98a; --w-sys-fg: #98580a;
  --w-shadow: 0 24px 60px -16px rgba(16,16,32,.35), 0 0 0 1px rgba(16,16,32,.06);
}
:host(.wisp-dark) {
  --w-bg: #15151c; --w-bg-2: #0d0d13; --w-line: #2a2a36; --w-fg: #f1f1f5; --w-muted: #7f7f90;
  --w-bubble: #1d1d27; --w-code: rgba(255,255,255,.1);
  --w-agent-bg: rgba(16,185,129,.14); --w-agent-line: rgba(16,185,129,.4); --w-agent-fg: #6ee7b7;
  --w-sys-bg: rgba(245,158,11,.14); --w-sys-line: rgba(245,158,11,.4); --w-sys-fg: #fcd34d;
  --w-shadow: 0 24px 60px -16px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.08);
}
* { box-sizing: border-box; }
.wisp-launcher {
  position: fixed; right: 20px; bottom: 20px; width: 56px; height: 56px; border: 0; border-radius: 999px;
  background: var(--wisp-accent); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 10px 30px -8px rgba(0,0,0,.4); transition: transform .15s ease;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
.wisp-launcher:hover { transform: translateY(-1px) scale(1.03); }
.wisp-launcher:focus-visible, .wisp-send:focus-visible, .wisp-close:focus-visible { outline: 3px solid color-mix(in srgb, var(--wisp-accent) 45%, transparent); outline-offset: 2px; }
.wisp-panel {
  position: fixed; right: 20px; bottom: 88px; width: min(380px, calc(100vw - 32px)); height: min(600px, calc(100vh - 110px));
  display: flex; flex-direction: column; background: var(--w-bg); border-radius: 18px; overflow: hidden;
  box-shadow: var(--w-shadow);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14px; color: var(--w-fg);
  transform-origin: bottom right; animation: wisp-in .18s ease;
}
@keyframes wisp-in { from { opacity: 0; transform: translateY(8px) scale(.98);} to { opacity: 1; transform: none; } }
.wisp-hidden { display: none; }
.wisp-header { display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: var(--wisp-accent); color: #fff; }
.wisp-avatar { width: 34px; height: 34px; border-radius: 999px; background: rgba(255,255,255,.22); display: flex; align-items: center; justify-content: center; }
.wisp-title { flex: 1; min-width: 0; }
.wisp-name { font-weight: 600; font-size: 14px; line-height: 1.2; }
.wisp-status { font-size: 11.5px; opacity: .85; }
.wisp-handoff .wisp-status::before { content: ""; display: inline-block; width: 7px; height: 7px; border-radius: 999px; background: #fbbf24; margin-right: 5px; }
.wisp-close { border: 0; background: transparent; color: #fff; cursor: pointer; padding: 4px; border-radius: 8px; display: flex; }
.wisp-close:hover { background: rgba(255,255,255,.15); }
.wisp-messages { flex: 1; overflow-y: auto; padding: 16px 14px; display: flex; flex-direction: column; gap: 10px; background: var(--w-bg-2); scrollbar-width: thin; }
.wisp-row { display: flex; flex-direction: column; align-items: flex-start; }
.wisp-user { align-items: flex-end; }
.wisp-system { align-items: center; }
.wisp-bubble { max-width: 86%; padding: 9px 12px; border-radius: 16px; line-height: 1.5; background: var(--w-bubble); border: 1px solid var(--w-line); border-bottom-left-radius: 6px; overflow-wrap: anywhere; }
.wisp-user .wisp-bubble { background: var(--wisp-accent); color: #fff; border-color: transparent; border-bottom-left-radius: 16px; border-bottom-right-radius: 6px; }
.wisp-agent .wisp-bubble { background: var(--w-agent-bg); border-color: var(--w-agent-line); }
.wisp-agent-tag { font-size: 10.5px; color: var(--w-agent-fg); margin: 0 0 3px 4px; font-weight: 600; }
.wisp-system .wisp-bubble { background: var(--w-sys-bg); border-color: var(--w-sys-line); color: var(--w-sys-fg); font-size: 12px; border-radius: 999px; padding: 5px 12px; text-align: center; }
.wisp-bubble p { margin: 0 0 .5em; } .wisp-bubble p:last-child { margin: 0; }
.wisp-bubble ul { margin: .3em 0; padding-left: 18px; }
.wisp-bubble code { background: var(--w-code); padding: 1px 4px; border-radius: 4px; font-size: .9em; }
.wisp-bubble .cite { color: var(--wisp-accent); font-weight: 600; font-size: .85em; }
:host(.wisp-dark) .wisp-bubble .cite { color: color-mix(in srgb, var(--wisp-accent) 55%, #fff); }
.wisp-user .wisp-bubble .cite { color: #fff; }
.wisp-typing { display: flex; gap: 4px; padding: 12px 14px; }
.wisp-typing span { width: 6px; height: 6px; border-radius: 999px; background: var(--w-muted); animation: wisp-blink 1.2s infinite ease-in-out; }
.wisp-typing span:nth-child(2) { animation-delay: .2s; } .wisp-typing span:nth-child(3) { animation-delay: .4s; }
@keyframes wisp-blink { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
.wisp-form { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--w-line); background: var(--w-bg); }
.wisp-input { flex: 1; resize: none; border: 1px solid var(--w-line); border-radius: 12px; padding: 9px 12px; font: inherit; line-height: 1.4; outline: none; max-height: 120px; background: var(--w-bg); color: var(--w-fg); }
.wisp-input::placeholder { color: var(--w-muted); }
.wisp-input:focus { border-color: var(--wisp-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--wisp-accent) 22%, transparent); }
.wisp-send { width: 38px; height: 38px; border: 0; border-radius: 12px; background: var(--wisp-accent); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.wisp-send:hover { filter: brightness(1.08); }
.wisp-powered { text-align: center; font-size: 10.5px; color: var(--w-muted); padding: 0 0 8px; background: var(--w-bg); }
.wisp-powered a { color: inherit; text-decoration: none; font-weight: 600; }
`;
