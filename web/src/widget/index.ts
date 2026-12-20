/**
 * Wisp embeddable chat widget.
 *
 * Usage: <script src="https://your-wisp.app/widget.js" data-bot-key="wsp_pk_..." async></script>
 * Optional: data-theme="light" (default) | "dark" | "auto" (follow the host page / OS).
 *
 * On a site that changes pages without loading them (React, Vue …) the chat stays
 * when the page changes. window.wispWidget.remove() takes it off again.
 *
 * Framework-free, renders inside a Shadow DOM so host-page CSS cannot leak in
 * (or out). Talks to the public API with the bot's public key. Built with
 * esbuild into /public/widget.js (see scripts/build-widget.mjs).
 */
import { faceSvg } from "../lib/faces";
import { citedNumbers, quoted, renderMarkdownLite } from "../lib/markdown-lite";
import { readableOn } from "../lib/readable-on";
import { streamChat } from "../lib/sse-client";
import { WIDGET_CSS } from "./styles";

/** What /api/v1/bot says about the chatbot. Without a picture it is drawn with face number `face`. */
type Config = { name: string; image: string | null; face: number; greeting: string; accentColor: string };
/** A passage an answer was written from; [1] in the text is the first one. */
type Cite = { sourceName: string; page?: number; excerpt?: string };
type Msg = { role: "user" | "assistant" | "agent" | "system"; content: string; id?: string; citations?: Cite[] };
/** The chat that is on the page now, for the page to take it off. */
type Running = { key: string; remove: () => void };

/* ----------------------------- helpers ----------------------------- */

function el(tag: string, className: string, attrs: Record<string, string> = {}) {
  const e = document.createElement(tag);
  e.className = className;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function findScript(): HTMLScriptElement | null {
  return document.querySelector('script[data-bot-key][src*="widget.js"]');
}

function persisted(key: string, make: () => string) {
  try {
    const v = localStorage.getItem(key);
    if (v) return v;
    const n = make();
    localStorage.setItem(key, n);
    return n;
  } catch {
    return make();
  }
}

function rand() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
}

const ICON_CHAT = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
const ICON_X = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
const ICON_SEND = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>`;

(function boot() {
  if (typeof window === "undefined") return;
  const script = (document.currentScript as HTMLScriptElement | null) ?? findScript();
  if (!script) return console.warn("[wisp] could not find widget script tag");
  const keyAttr = script.dataset.botKey;
  if (!keyAttr) return console.warn("[wisp] missing data-bot-key attribute");
  const botKey: string = keyAttr;
  const base = script.dataset.apiBase ?? new URL(script.src, location.href).origin;
  // The page changed while this file was loading, and took its script tag along.
  if (!script.isConnected) return;

  // One chat per page: the same one isn't started twice, and another chatbot's takes the place of the first.
  const page = window as unknown as { wispWidget?: Running };
  if (page.wispWidget?.key === botKey) return;
  page.wispWidget?.remove();
  /** Ends everything the chat started: requests, timers and listeners. */
  const ended = new AbortController();
  const { signal } = ended;
  page.wispWidget = {
    key: botKey,
    remove() {
      ended.abort();
      host.remove();
      if (page.wispWidget?.key === botKey) delete page.wispWidget;
    },
  };

  const visitorId = persisted("wisp:visitor", () => rand());
  const convKey = `wisp:conv:${botKey}`;
  let conversationId: string | null = localStorage.getItem(convKey);
  let status: "open" | "handoff" | "closed" = "open";
  let busy = false;
  let open = false;
  let lastSeen: string | null = null;

  const host = document.createElement("div");
  host.id = "wisp-widget";
  host.style.cssText = "all:initial;position:fixed;z-index:2147483000;bottom:0;right:0;";
  document.body.appendChild(host);
  const root = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = WIDGET_CSS;
  root.appendChild(style);

  // Theme: "auto" follows the host page (data-theme / .dark on <html>) and, failing that, the OS.
  const themePref = script.dataset.theme ?? "light";
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const applyTheme = () => {
    let dark = themePref === "dark";
    if (themePref === "auto") {
      const html = document.documentElement;
      const explicit = html.getAttribute("data-theme");
      dark = explicit ? explicit === "dark" : html.classList.contains("dark") || media.matches;
    }
    host.classList.toggle("wisp-dark", dark);
  };
  applyTheme();
  if (themePref === "auto") {
    media.addEventListener("change", applyTheme, { signal });
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    signal.addEventListener("abort", () => observer.disconnect());
  }

  const launcher = el("button", "wisp-launcher", { "aria-label": "Open chat" });
  launcher.innerHTML = ICON_CHAT;
  const panel = el("div", "wisp-panel wisp-hidden", { role: "dialog", "aria-label": "Support chat" });
  panel.innerHTML = `
    <div class="wisp-header">
      <div class="wisp-avatar"></div>
      <div class="wisp-title"><div class="wisp-name">…</div><div class="wisp-status">Online</div></div>
      <button class="wisp-close" aria-label="Close">${ICON_X}</button>
    </div>
    <div class="wisp-messages"></div>
    <form class="wisp-form">
      <textarea class="wisp-input" rows="1" placeholder="Write a message…"></textarea>
      <button class="wisp-send" type="submit" aria-label="Send">${ICON_SEND}</button>
    </form>
    <div class="wisp-powered">Powered by <a href="${base}" target="_blank" rel="noopener">Wisp</a></div>`;
  root.append(panel, launcher);

  const $ = <T extends HTMLElement>(sel: string) => panel.querySelector(sel) as T;
  const messagesEl = $<HTMLDivElement>(".wisp-messages");
  const inputEl = $<HTMLTextAreaElement>(".wisp-input");
  const nameEl = $<HTMLDivElement>(".wisp-name");
  const avatarEl = $<HTMLDivElement>(".wisp-avatar");
  const statusEl = $<HTMLDivElement>(".wisp-status");
  const form = $<HTMLFormElement>(".wisp-form");

  let config: Config = { name: "Assistant", image: null, face: 0, greeting: "Hi! How can I help?", accentColor: "#2340e6" };

  fetch(`${base}/api/v1/bot`, { headers: { "X-Bot-Key": botKey }, signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((c: Config) => {
      config = c;
      nameEl.textContent = c.name;
      showPicture(c);
      const on = readableOn(c.accentColor);
      host.style.setProperty("--wisp-accent", c.accentColor);
      host.style.setProperty("--wisp-on", on);
      host.classList.toggle("wisp-pale", on !== "#ffffff");
      if (messagesEl.childElementCount === 0) addMessage({ role: "assistant", content: c.greeting });
    })
    .catch(() => {
      nameEl.textContent = "Assistant";
      addMessage({ role: "system", content: "Chat is unavailable right now." });
    });

  /** Its picture or, without one (or when the picture can't be loaded), its face. */
  function showPicture(c: Config) {
    avatarEl.innerHTML = faceSvg(c.face);
    if (!c.image) return;
    const img = new Image();
    img.alt = "";
    img.onload = () => avatarEl.replaceChildren(img);
    img.src = c.image;
  }

  launcher.addEventListener("click", () => toggle(!open));
  $(".wisp-close").addEventListener("click", () => toggle(false));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send(inputEl.value);
  });
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(inputEl.value);
    }
  });
  inputEl.addEventListener("input", () => {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
  });

  function toggle(next: boolean) {
    open = next;
    panel.classList.toggle("wisp-hidden", !open);
    launcher.innerHTML = open ? ICON_X : ICON_CHAT;
    launcher.setAttribute("aria-label", open ? "Close chat" : "Open chat");
    if (open) {
      inputEl.focus();
      if (conversationId && messagesEl.childElementCount <= 1) loadHistory();
    }
  }

  async function loadHistory() {
    if (!conversationId) return;
    try {
      const r = await fetch(`${base}/api/v1/conversations/${conversationId}`, { headers: { "X-Bot-Key": botKey }, signal });
      if (!r.ok) {
        localStorage.removeItem(convKey);
        conversationId = null;
        return;
      }
      const data = (await r.json()) as { conversation: { status: typeof status }; messages: (Msg & { createdAt: string })[] };
      messagesEl.innerHTML = "";
      addMessage({ role: "assistant", content: config.greeting });
      for (const m of data.messages) {
        if (m.role === "user" || m.role === "assistant" || m.role === "agent") {
          const bubble = addMessage(m);
          if (m.role === "assistant") addSources(bubble, m.content, m.citations);
        }
        lastSeen = m.createdAt;
      }
      setStatus(data.conversation.status);
    } catch {}
  }

  function setStatus(s: typeof status) {
    status = s;
    statusEl.textContent = s === "handoff" ? "A team member is with you" : s === "closed" ? "Conversation closed" : "Online";
    panel.classList.toggle("wisp-handoff", s === "handoff");
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    busy = true;
    inputEl.value = "";
    inputEl.style.height = "auto";
    addMessage({ role: "user", content: q });
    const bubble = addMessage({ role: "assistant", content: "", id: "pending" });
    bubble.classList.add("wisp-typing");
    bubble.innerHTML = `<span></span><span></span><span></span>`;
    let acc = "";
    let cites: Cite[] = [];

    await streamChat(
      `${base}/api/v1/chat`,
      { message: q, conversationId, visitorId },
      {
        onMeta: (m) => {
          conversationId = m.conversationId;
          localStorage.setItem(convKey, m.conversationId);
        },
        onCitations: (c) => {
          cites = c;
        },
        onDelta: (t) => {
          if (!acc) bubble.classList.remove("wisp-typing");
          acc += t;
          bubble.innerHTML = renderMarkdownLite(acc);
          scroll();
        },
        onHandoff: () => {
          setStatus("handoff");
          if (!acc) {
            bubble.remove();
          }
          addMessage({ role: "system", content: "You're being connected to a team member. Replies will appear here." });
        },
        onError: (msg) => {
          bubble.classList.remove("wisp-typing");
          bubble.textContent = acc || msg || "Sorry, something went wrong. Please try again.";
        },
        onDone: () => {
          bubble.classList.remove("wisp-typing");
          if (!acc && bubble.isConnected && status !== "handoff") bubble.remove();
          if (acc && bubble.isConnected) addSources(bubble, acc, cites);
          lastSeen = new Date().toISOString();
        },
      },
      { headers: { "X-Bot-Key": botKey }, signal },
    ).catch((err: Error) => {
      if (signal.aborted) return;
      bubble.classList.remove("wisp-typing");
      console.warn("[wisp]", err);
      bubble.textContent = "Sorry, the assistant could not be reached. Please try again.";
    });
    busy = false;
  }

  // Poll for human-agent replies while the panel is open.
  const poll = setInterval(async () => {
    if (!open || !conversationId || busy) return;
    try {
      const url = new URL(`${base}/api/v1/conversations/${conversationId}`);
      if (lastSeen) url.searchParams.set("after", lastSeen);
      const r = await fetch(url, { headers: { "X-Bot-Key": botKey }, signal });
      if (!r.ok) return;
      const data = (await r.json()) as { conversation: { status: typeof status }; messages: (Msg & { createdAt: string })[] };
      for (const m of data.messages) {
        if (m.role === "agent") addMessage(m);
        lastSeen = m.createdAt;
      }
      if (data.conversation.status !== status) setStatus(data.conversation.status);
    } catch {}
  }, 4000);
  signal.addEventListener("abort", () => clearInterval(poll));

  function addMessage(m: Msg) {
    const row = el("div", `wisp-row wisp-${m.role}`);
    const bubble = el("div", "wisp-bubble");
    if (m.role === "user") bubble.textContent = m.content;
    else if (m.role === "system") bubble.textContent = m.content;
    else bubble.innerHTML = renderMarkdownLite(m.content);
    if (m.role === "agent") {
      const tag = el("div", "wisp-agent-tag");
      tag.textContent = "Team member";
      row.appendChild(tag);
    }
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scroll();
    return bubble;
  }

  /**
   * Lists the sources an answer cites under its bubble ("1 refund-policy.pdf, p. 2").
   * Only passages the text actually points at with [n] are shown; pressing one
   * opens the passage itself.
   */
  function addSources(bubble: HTMLElement, content: string, citations: Cite[] | undefined) {
    const row = bubble.parentElement;
    if (!row || !citations || citations.length === 0) return;
    const numbers = citedNumbers(content, citations.length);
    if (numbers.length === 0) return;

    const list = el("div", "wisp-sources");
    const quote = el("div", "wisp-quote wisp-hidden");
    let open = 0;
    for (const n of numbers) {
      const c = citations[n - 1];
      const item = el("button", "wisp-source", { type: "button", "aria-expanded": "false" });
      const num = el("span", "wisp-source-n");
      num.textContent = String(n);
      const name = el("span", "wisp-source-name");
      name.textContent = c.sourceName + (c.page ? `, p. ${c.page}` : "");
      item.append(num, name);
      const { excerpt } = c;
      if (excerpt) {
        item.addEventListener("click", () => {
          open = open === n ? 0 : n;
          for (const other of Array.from(list.children)) other.setAttribute("aria-expanded", "false");
          if (open) item.setAttribute("aria-expanded", "true");
          quote.textContent = open ? quoted(excerpt) : "";
          quote.classList.toggle("wisp-hidden", !open);
          if (open) quote.scrollIntoView({ block: "nearest" });
        });
      }
      list.appendChild(item);
    }
    row.append(list, quote);
    scroll();
  }

  function scroll() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }
})();

