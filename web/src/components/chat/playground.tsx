"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, RotateCcw } from "lucide-react";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Knot } from "@/components/ui/knot";
import { ThreadLink } from "@/components/ui/thread";
import { fieldClass } from "@/components/ui/input";
import { streamChat, type ChatCitation } from "@/lib/sse-client";
import { citedNumbers, cn, renderMarkdownLite } from "@/lib/utils";

type Msg = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations?: ChatCitation[];
  streaming?: boolean;
  error?: boolean;
};

const SUGGESTIONS = ["What is your refund policy?", "How do I reset my password?", "Can I talk to a human?"];

export function Playground({
  projectId,
  base,
  botName,
  greeting,
  hasSources,
}: {
  projectId: string;
  /** The project's address, e.g. /app/acme (for links into the knowledge base and inbox). */
  base: string;
  botName: string;
  greeting: string;
  hasSources: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([{ id: "greet", role: "assistant", content: greeting }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  // The answer whose retrieved passages are shown on the right.
  const [active, setActive] = useState<{ id: string | null; citations: ChatCitation[] }>({ id: null, citations: [] });
  const [status, setStatus] = useState<"bot" | "handoff">("bot");
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const activeMessage = messages.find((m) => m.id === active.id);
  const cited = useMemo(() => citedNumbers(activeMessage?.content ?? "", active.citations.length), [activeMessage?.content, active.citations.length]);
  // Threads are drawn once the answer is complete and its source chips exist.
  const linked = activeMessage && !activeMessage.streaming ? cited.slice(0, 4) : [];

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
      { projectId, message: q, conversationId },
      {
        onMeta: (meta) => setConversationId(meta.conversationId),
        onCitations: (c) => {
          citations = c;
          setActive({ id: assistantId, citations: c });
        },
        onDelta: (t) =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content + t } : x))),
        onHandoff: (reason) => {
          setStatus("handoff");
          setMessages((m) => [...m, { id: crypto.randomUUID(), role: "system", content: reason ?? "" }]);
        },
        onError: (msg) =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content || msg, error: !x.content, streaming: false } : x))),
        onDone: () =>
          setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, citations, streaming: false } : x))),
      },
      { signal: ctrl.signal },
    ).catch((err) => {
      setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: err.message, error: true, streaming: false } : x)));
    });
    setBusy(false);
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([{ id: "greet", role: "assistant", content: greeting }]);
    setConversationId(null);
    setActive({ id: null, citations: [] });
    setStatus("bot");
    setBusy(false);
  }

  return (
    <div className="relative grid gap-x-10 gap-y-8 lg:grid-cols-5">
      {/* Chat column */}
      <div className="flex h-[calc(100dvh-13.5rem)] min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface lg:col-span-3">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
              <Mark className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold text-fg">{botName}</div>
              <div className={cn("flex items-center gap-1.5 text-[13px]", status === "handoff" ? "text-human-text" : "text-fg-3")}>
                {status === "handoff" && <span className="size-1.5 rounded-full bg-human" aria-hidden />}
                {status === "handoff" ? "Waiting for a human" : "Answering from your knowledge base"}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {conversationId && (
              <span className="hidden rounded-full bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-fg-3 sm:inline" title="Conversation id">
                {conversationId.slice(0, 8)}
              </span>
            )}
            <Button variant="ghost" size="sm" onClick={reset}>
              <RotateCcw className="size-3.5" /> New chat
            </Button>
          </div>
        </div>

        <div ref={scrollRef} data-thread-clip className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {!hasSources && (
            <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn-text">
              You have no indexed sources yet, so answers will be empty. Add one under{" "}
              <Link href={`${base}/knowledge`} className="font-[550] underline underline-offset-4">
                Knowledge base
              </Link>
              .
            </div>
          )}
          {messages.map((m) => (
            <MessageRow
              key={m.id}
              msg={m}
              base={base}
              active={m.id === active.id}
              conversationId={conversationId}
              onCite={() => m.citations && setActive({ id: m.id, citations: m.citations })}
            />
          ))}
        </div>

        {messages.length === 1 && (
          <div className="flex flex-wrap gap-2 px-5 pb-3">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] text-fg-2 transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-text focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex items-end gap-2 border-t border-line p-3.5"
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
            placeholder="Ask what a customer would ask…"
            className={cn(fieldClass, "max-h-32 min-h-11 flex-1 resize-none rounded-3xl px-4 py-2.5 text-[15px]")}
          />
          <Button type="submit" disabled={!input.trim()} loading={busy} aria-label="Send" className="size-11 px-0">
            {!busy && <ArrowUp className="size-5" />}
          </Button>
        </form>
      </div>

      {/* Retrieval column */}
      <div className="min-w-0 lg:col-span-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">Retrieved context</h2>
          <span className="text-[13px] text-fg-3">top {active.citations.length || 0} by cosine similarity</span>
        </div>
        <div data-thread-clip className="mt-4 space-y-3 overflow-y-auto lg:max-h-[calc(100dvh-16.5rem)]">
          {active.citations.length === 0 ? (
            <p className="text-sm leading-relaxed text-fg-3">
              Ask a question to see which passages were pulled from pgvector and handed to the model. Click a bot answer to reload its context.
            </p>
          ) : (
            active.citations.map((c, i) => {
              const isCited = cited.includes(i + 1);
              return (
                <article key={c.chunkId} className={cn("rounded-2xl p-4", isCited ? "bg-brand-soft" : "bg-surface-2/70")}>
                  <header className="flex items-center gap-2.5">
                    <Knot tone={isCited ? "brand" : "neutral"} filled={isCited} data-thread-to={i + 1} className="relative z-10">
                      {i + 1}
                    </Knot>
                    <div className="min-w-0 flex-1 truncate text-sm font-[550] text-fg" title={c.sourceName}>
                      {c.sourceName}
                      {c.page ? <span className="font-normal text-fg-3">, p. {c.page}</span> : null}
                    </div>
                    <Score score={c.score} />
                  </header>
                  <p className={cn("passage mt-2.5 line-clamp-5 text-sm", !isCited && "text-fg-2")}>{c.excerpt}</p>
                  <p className={cn("mt-2 text-xs", isCited ? "font-[550] text-brand-text" : "text-fg-3")}>{isCited ? "Cited in the answer" : "Retrieved, not cited"}</p>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* The thread: each citation under the active answer is tied to its passage (wide screens). */}
      {linked.map((n, lane) => (
        <ThreadLink
          key={`${active.id}-${n}`}
          from={`[data-thread-from="${n}"]`}
          to={`[data-thread-to="${n}"]`}
          route="gutter"
          lane={lane}
          animate
          className="hidden text-brand lg:block"
        />
      ))}
    </div>
  );
}

/** Similarity as a short meter with the number beside it. */
function Score({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(1, score)) * 100;
  return (
    <div className="flex shrink-0 items-center gap-2" title={`similarity ${score.toFixed(3)}`}>
      <div className="h-1 w-12 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-fg-3">{score.toFixed(2)}</span>
    </div>
  );
}

function MessageRow({
  msg,
  base,
  active,
  conversationId,
  onCite,
}: {
  msg: Msg;
  base: string;
  active: boolean;
  conversationId: string | null;
  onCite: () => void;
}) {
  if (msg.role === "system") {
    // The content of a handoff notice is the reason the assistant gave, if any.
    const reason = msg.content && !/[.!?]$/.test(msg.content) ? `${msg.content}.` : msg.content;
    return (
      <div className="flex items-start gap-2.5 rounded-2xl bg-human-soft px-4 py-3 text-sm text-human-text">
        <span className="mt-[0.45rem] size-2 shrink-0 rounded-full bg-human" aria-hidden />
        <p>
          <span className="font-[550]">Handed off to a human.</span> {reason}{" "}
          {conversationId ? (
            <Link href={`${base}/inbox/${conversationId}`} className="whitespace-nowrap underline underline-offset-4">
              Open it in the inbox
            </Link>
          ) : (
            "Check the Inbox."
          )}
        </p>
      </div>
    );
  }

  if (msg.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-brand px-4 py-2.5 text-[15px] leading-relaxed text-brand-fg">{msg.content}</div>
      </div>
    );
  }

  // An answer that failed has nothing to cite, whatever was retrieved for it.
  const citations = msg.error ? [] : (msg.citations ?? []);
  const cited = citedNumbers(msg.content, citations.length);
  const clickable = citations.length > 0;

  return (
    <div className="flex flex-col items-start">
      <div
        onClick={clickable ? onCite : undefined}
        className={cn(
          "max-w-[86%] rounded-3xl rounded-bl-lg px-4 py-2.5 text-[15px] leading-relaxed transition-shadow",
          msg.error ? "bg-danger-soft text-danger-text" : "bg-surface-2 text-fg",
          clickable && "cursor-pointer",
          active && clickable && "ring-[1.5px] ring-brand",
        )}
      >
        {msg.streaming && !msg.content ? (
          <span className="flex gap-1 py-2" aria-label="Thinking">
            <span className="typing-dot size-1.5 rounded-full bg-fg-3" />
            <span className="typing-dot size-1.5 rounded-full bg-fg-3" />
            <span className="typing-dot size-1.5 rounded-full bg-fg-3" />
          </span>
        ) : msg.error ? (
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-1 size-4 shrink-0" /> {msg.content}
          </span>
        ) : (
          <div className="prose-chat" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(msg.content) }} />
        )}
      </div>

      {/* One source per line, so each thread can leave its chip without crossing another. */}
      {clickable && (
        <div className="mt-2 flex flex-col items-start gap-1 pl-1">
          {cited.map((n) => {
            const c = citations[n - 1];
            return (
              <button
                key={n}
                type="button"
                onClick={onCite}
                className="flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 text-[13px] text-fg-2 transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
                title="Show the passage this answer cites"
              >
                <Knot tone="brand" filled={active} className="size-5 text-[10px]">
                  {n}
                </Knot>
                <span className="max-w-52 truncate">
                  {c.sourceName}
                  {c.page ? `, p. ${c.page}` : ""}
                </span>
                {/* Where this citation's thread leaves the chip (see <ThreadLink> below). */}
                {active && <span data-thread-from={n} className="-mr-1.5 ml-1 hidden size-1 rounded-full bg-brand lg:block" aria-hidden />}
              </button>
            );
          })}
          {cited.length === 0 && (
            <button
              type="button"
              onClick={onCite}
              className="rounded-full px-1 text-[13px] text-fg-3 underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
            >
              {citations.length} passage{citations.length > 1 ? "s" : ""} retrieved, none cited
            </button>
          )}
        </div>
      )}
    </div>
  );
}
