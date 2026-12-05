"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, RotateCcw, Send, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { streamChat, type ChatCitation } from "@/lib/sse-client";
import { cn, renderMarkdownLite } from "@/lib/utils";

type Msg = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations?: ChatCitation[];
  streaming?: boolean;
};

const SUGGESTIONS = ["What is your refund policy?", "How do I reset my password?", "Can I talk to a human?"];

export function Playground({ botName, greeting, hasSources }: { botName: string; greeting: string; hasSources: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([{ id: "greet", role: "assistant", content: greeting }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [activeCitations, setActiveCitations] = useState<ChatCitation[]>([]);
  const [status, setStatus] = useState<"bot" | "handoff">("bot");
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    const userId = crypto.randomUUID();
    const assistantId = crypto.randomUUID();
    setMessages((m) => [
      ...m,
      { id: userId, role: "user", content: q },
      { id: assistantId, role: "assistant", content: "", streaming: true },
    ]);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let citations: ChatCitation[] = [];

    await streamChat(
      "/api/chat",
      { message: q, conversationId },
      {
        onMeta: (meta) => setConversationId(meta.conversationId),
        onCitations: (c) => {
          citations = c;
          setActiveCitations(c);
        },
        onDelta: (t) =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content + t } : x))),
        onHandoff: (reason) => {
          setStatus("handoff");
          setMessages((m) => [
            ...m,
            { id: crypto.randomUUID(), role: "system", content: `Handed off to a human${reason ? ` — ${reason}` : ""}. Check the Inbox.` },
          ]);
        },
        onError: (msg) =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content || `⚠️ ${msg}`, streaming: false } : x))),
        onDone: () =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, citations, streaming: false } : x))),
      },
      { signal: ctrl.signal },
    ).catch((err) => {
      setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: `⚠️ ${err.message}`, streaming: false } : x)));
    });
    setBusy(false);
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([{ id: "greet", role: "assistant", content: greeting }]);
    setConversationId(null);
    setActiveCitations([]);
    setStatus("bot");
    setBusy(false);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* Chat column */}
      <div className="flex h-[calc(100vh-14rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft lg:col-span-3">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-brand-fg">
              <Bot className="size-4" />
            </span>
            <div>
              <div className="text-sm font-semibold">{botName}</div>
              <div className="text-[11px] text-fg-3">{status === "handoff" ? "Waiting for a human" : "Answering from your knowledge base"}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {conversationId && <Badge>conv · {conversationId.slice(0, 8)}</Badge>}
            <Button variant="ghost" size="sm" onClick={reset}><RotateCcw className="size-3.5" /> New chat</Button>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {!hasSources && (
            <div className="rounded-xl border border-warn-line bg-warn-soft px-3 py-2 text-xs text-warn-text">
              You have no indexed sources yet, so answers will be empty. Add one under Knowledge base.
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} msg={m} onCite={() => m.citations && setActiveCitations(m.citations)} />
          ))}
        </div>

        {messages.length === 1 && (
          <div className="flex flex-wrap gap-2 px-4 pb-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-fg-2 transition-colors hover:border-brand-line hover:text-brand-text">
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex items-end gap-2 border-t border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Ask something your customers would ask…"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-4 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring"
          />
          <Button type="submit" disabled={!input.trim()} loading={busy} aria-label="Send">
            <Send className="size-4" />
          </Button>
        </form>
      </div>

      {/* Retrieval column */}
      <div className="lg:col-span-2">
        <div className="rounded-2xl border border-line bg-surface shadow-soft">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <Sparkles className="size-4 text-brand-text" />
            <h3 className="text-sm font-semibold">Retrieved context</h3>
            <span className="ml-auto text-[11px] text-fg-3">top {activeCitations.length || 0} by cosine similarity</span>
          </div>
          <div className="max-h-[calc(100vh-18rem)] space-y-3 overflow-y-auto p-4">
            {activeCitations.length === 0 ? (
              <p className="text-sm text-fg-3">
                Ask a question to see which passages were pulled from pgvector and handed to the model. Click a bot answer to reload its context.
              </p>
            ) : (
              activeCitations.map((c, i) => (
                <div key={c.chunkId} className="rounded-xl border border-line bg-surface-2/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate text-xs font-medium text-fg">
                      <span className="mr-1.5 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-text">[{i + 1}]</span>
                      {c.sourceName}
                      {c.page ? <span className="text-fg-4"> · p.{c.page}</span> : null}
                    </div>
                    <ScoreBar score={c.score} />
                  </div>
                  <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-fg-2">{c.excerpt}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreBar({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(1, score)) * 100;
  return (
    <div className="flex shrink-0 items-center gap-1.5" title={`similarity ${score.toFixed(3)}`}>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[10px] text-fg-3">{score.toFixed(2)}</span>
    </div>
  );
}

function MessageBubble({ msg, onCite }: { msg: Msg; onCite: () => void }) {
  if (msg.role === "system") {
    return <div className="mx-auto max-w-md rounded-full bg-warn-soft px-3 py-1 text-center text-[11px] text-warn-text ring-1 ring-warn-line">{msg.content}</div>;
  }
  const isUser = msg.role === "user";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", isUser ? "bg-surface-3 text-fg-2" : "bg-brand-soft text-brand-text")}>
        {isUser ? <UserRound className="size-3.5" /> : <Bot className="size-3.5" />}
      </span>
      <div
        onClick={!isUser ? onCite : undefined}
        className={cn(
          "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          isUser ? "rounded-tr-md bg-brand text-brand-fg" : "cursor-pointer rounded-tl-md border border-line bg-surface-2 text-fg hover:border-line-strong",
        )}
      >
        {msg.streaming && !msg.content ? (
          <span className="flex gap-1 py-1">
            <span className="typing-dot size-1.5 rounded-full bg-surface-20" />
            <span className="typing-dot size-1.5 rounded-full bg-surface-20" />
            <span className="typing-dot size-1.5 rounded-full bg-surface-20" />
          </span>
        ) : isUser ? (
          msg.content
        ) : (
          <div className="prose-chat" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(msg.content) }} />
        )}
        {msg.citations && msg.citations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {msg.citations.slice(0, 3).map((c, i) => (
              <span key={c.chunkId} className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] text-fg-3 ring-1 ring-inset ring-line">
                [{i + 1}] {c.sourceName}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
