"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, ChevronDown, RotateCcw } from "lucide-react";
import { Pane, PaneBar, Panes } from "@/components/app/panes";
import { SourceIcon } from "@/components/app/source-actions";
import { WayLink } from "@/components/app/way";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { Button } from "@/components/ui/button";
import { Knot } from "@/components/ui/knot";
import { ThreadLink } from "@/components/ui/thread";
import { fieldClass, Notice } from "@/components/ui/input";
import { backingSentences, statementFor } from "@/lib/passage";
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

/** What to try before any customer has asked anything. */
const FIRST_QUESTIONS = ["What can you help me with?", "What is your refund policy?"];
/** Always worth trying: it shows the handover to a person. */
const ASK_FOR_PERSON = "Can I talk to a person?";

/**
 * Talking to the assistant as a customer would, next to what it read to
 * answer: the chat on the left, the evidence on the right. Each citation
 * under the open answer is tied to its passage, and the sentence the answer
 * rests on is marked in it.
 */
export function Playground({
  chatbot,
  base,
  sources,
  questions,
}: {
  chatbot: Look & { id: string; name: string; greeting: string };
  /** The chatbot's address, e.g. /app/larch (for links into the knowledge base and inbox). */
  base: string;
  /** What is indexed and can be answered from. */
  sources: { id: string; name: string; type: string }[];
  /** Questions customers asked lately. */
  questions: string[];
}) {
  const [messages, setMessages] = useState<Msg[]>([{ id: "greet", role: "assistant", content: chatbot.greeting }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  // The answer whose passages are shown on the right.
  const [activeId, setActiveId] = useState<string | null>(null);
  const [handedOver, setHandedOver] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Follow the answer as it is written. The greeting is read from its beginning.
  useEffect(() => {
    if (messages.length > 1) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const active = messages.find((m) => m.id === activeId);
  const cited = useMemo(() => citedNumbers(active?.content ?? "", active?.citations?.length ?? 0), [active?.content, active?.citations?.length]);
  // Threads are drawn once the answer is complete and its source chips exist.
  const linked = active && !active.streaming && !active.error ? cited.slice(0, 4) : [];
  const suggestions = [...(questions.length > 0 ? questions.slice(0, 4) : FIRST_QUESTIONS), ASK_FOR_PERSON];

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    const assistantId = crypto.randomUUID();
    setMessages((m) => [
      ...m,
      { id: crypto.randomUUID(), role: "user", content: q },
      { id: assistantId, role: "assistant", content: "", streaming: true },
    ]);
    const patch = (change: (m: Msg) => Partial<Msg>) => setMessages((list) => list.map((m) => (m.id === assistantId ? { ...m, ...change(m) } : m)));

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    await streamChat(
      "/api/chat",
      { chatbotId: chatbot.id, message: q, conversationId },
      {
        onMeta: (meta) => setConversationId(meta.conversationId),
        onCitations: (citations) => {
          patch(() => ({ citations }));
          setActiveId(assistantId);
        },
        onDelta: (t) => patch((m) => ({ content: m.content + t })),
        onHandoff: (reason) => {
          setHandedOver(true);
          setMessages((m) => [...m, { id: crypto.randomUUID(), role: "system", content: reason ?? "" }]);
        },
        onError: (msg) => patch((m) => ({ content: m.content || msg, error: !m.content, streaming: false })),
        onDone: () => patch(() => ({ streaming: false })),
      },
      { signal: ctrl.signal },
    ).catch((err) => patch(() => ({ content: err.message, error: true, streaming: false })));
    setBusy(false);
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([{ id: "greet", role: "assistant", content: chatbot.greeting }]);
    setConversationId(null);
    setActiveId(null);
    setHandedOver(false);
    setBusy(false);
  }

  return (
    <Panes className="relative">
      {/* The chat, as a customer sees it: the chatbot on the left, what you write on the right. */}
      <Pane className="flex-1" aria-label="Chat">
        <PaneBar className="justify-between">
          <h1 className="title min-w-0 text-2xl text-fg">Playground</h1>
          {messages.length > 1 && (
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw className="size-4" strokeWidth={2} /> New chat
            </Button>
          )}
        </PaneBar>

        <div className="wallpaper inside flex min-h-0 flex-1 flex-col">
          <div ref={scrollRef} data-thread-clip className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-6 sm:px-5 xl:px-7">
            {sources.length === 0 && (
              <Notice tone="warn" className="mb-5">
                Nothing is indexed yet, so the assistant has nothing to answer from. Start in the{" "}
                <WayLink href={`${base}/knowledge`} className="font-[620] underline underline-offset-4">
                  knowledge base
                </WayLink>
                .
              </Notice>
            )}
            {messages.length === 1 ? (
              <div className="m-auto flex max-w-2xl flex-col items-center py-4 text-center">
                <ChatbotPicture {...chatbot} className="size-20 shadow-soft sm:size-28" />
                <p className="relative mt-5 rounded-3xl bg-bg px-6 py-4 text-lg leading-snug text-fg shadow-soft [overflow-wrap:anywhere]">
                  <span aria-hidden className="absolute -top-2.5 left-1/2 h-3 w-5 -translate-x-1/2 bg-bg [clip-path:polygon(50%_0,100%_100%,0_100%)]" />
                  {chatbot.greeting}
                </p>
                <h2 className="mt-7 text-[15px] font-[620] text-fg-2">{questions.length > 0 ? "Customers asked lately" : "Try asking"}</h2>
                <ul className="mt-3 flex flex-wrap justify-center gap-2">
                  {suggestions.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => send(s)}
                        className="rounded-3xl rounded-br-md bg-bubble px-[1.125rem] py-2.5 text-left text-base leading-snug text-bubble-fg shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((m) => (
                  <MessageRow key={m.id} msg={m} base={base} chatbot={chatbot} active={m.id === activeId} conversationId={conversationId} onOpen={() => setActiveId(m.id)} />
                ))}
              </div>
            )}
          </div>
        </div>

        <form
          className="flex shrink-0 items-end gap-2.5 border-t border-line p-3 md:p-4"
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
            aria-label="Your question"
            placeholder={handedOver ? "The assistant is quiet now; a person answers from the inbox" : "Ask what a customer would ask"}
            className={cn(fieldClass, "max-h-32 min-h-12 flex-1 resize-none py-[0.6875rem] leading-normal")}
          />
          <Button type="submit" disabled={!input.trim()} loading={busy} aria-label="Send" className="size-12 px-0">
            {!busy && <ArrowUp className="size-5" strokeWidth={2.25} />}
          </Button>
        </form>
      </Pane>

      {/* The evidence (wide screens; elsewhere each source opens under its answer) */}
      <Pane className="hidden w-[21rem] shrink-0 lg:flex xl:w-[27rem] 2xl:w-[31rem]" aria-label="What the assistant read">
        <PaneBar>
          <h2 className="title text-xl text-fg">{active?.citations?.length ? "What it read" : "What it can read"}</h2>
        </PaneBar>
        {active?.citations?.length ? (
          <div className="wallpaper inside flex min-h-0 flex-1 flex-col">
            <div data-thread-clip className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-6 pl-9 pr-5">
              <Evidence key={active.id} answer={active} cited={cited} base={base} />
            </div>
          </div>
        ) : (
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-2">
            {sources.map((s) => (
              <li key={s.id}>
                <WayLink href={`${base}/knowledge/${s.id}`} className="flex items-center gap-3.5 rounded-2xl px-3 py-2 text-base font-[520] text-fg transition-colors hover:bg-brand-soft hover:text-brand-text focus-visible:outline-offset-[-2px]">
                  <SourceIcon type={s.type} className="size-9 rounded-[0.6875rem]" />
                  <span className="truncate">{s.name}</span>
                </WayLink>
              </li>
            ))}
            {sources.length === 0 && <li className="px-3 py-3 text-base text-fg-3">No sources yet.</li>}
          </ul>
        )}
      </Pane>

      {/* The thread: each citation under the open answer is tied to its passage. */}
      {linked.map((n, lane) => (
        <ThreadLink key={`${activeId}-${n}`} from={`[data-thread-from="${n}"]`} to={`[data-thread-to="${n}"]`} route="gutter" lane={lane} animate className="hidden text-brand lg:block" />
      ))}
    </Panes>
  );
}

/** The passages behind an answer: the cited ones as pieces of their documents, then the ones it was given but didn't use. */
function Evidence({ answer, cited, base }: { answer: Msg; cited: number[]; base: string }) {
  const citations = answer.citations ?? [];
  const rest = citations.map((_, i) => i + 1).filter((n) => !cited.includes(n));
  return (
    <div className="space-y-5">
      {cited.map((n) => (
        <PassageSheet key={n} n={n} citation={citations[n - 1]} answer={answer.content} base={base} />
      ))}
      {!answer.streaming && cited.length === 0 && <p className="rounded-2xl bg-bg px-4 py-3 text-[15px] text-fg-2 shadow-soft">The answer doesn&apos;t point at any passage.</p>}
      {!answer.streaming && rest.length > 0 && (
        <section className="rounded-2xl bg-bg px-4 pb-1 pt-3.5 shadow-soft">
          <h3 className="text-[15px] font-[620] text-fg">Found, but not used</h3>
          <ul className="mt-1 divide-y divide-line">
            {rest.map((n) => (
              <Unused key={n} n={n} citation={citations[n - 1]} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * A cited passage as a piece of its document, with the sentence the answer
 * rests on marked. Long passages open around the mark. `bare` leaves out the
 * heading and number, for when it opens right under the chip that says both.
 */
function PassageSheet({ n, citation: c, answer, base, bare = false, className }: { n: number; citation: ChatCitation; answer: string; base: string; bare?: boolean; className?: string }) {
  const [whole, setWhole] = useState(false);
  const parts = backingSentences(c.content ?? c.excerpt, statementFor(answer, n));
  const first = parts.findIndex((p) => p.marked);
  // One sentence of context on either side; without a mark, the beginning.
  const from = first === -1 ? 0 : Math.max(0, first - 1);
  const lastMarked = parts.findLastIndex((p) => p.marked);
  const to = first === -1 ? Math.min(parts.length, 3) : Math.min(parts.length, lastMarked + 2);
  const cut = !whole && (from > 0 || to < parts.length);
  const shown = whole ? parts : parts.slice(from, to);

  return (
    <article className={cn("sheet relative px-5 pb-4 pt-4", className)}>
      {!bare && (
        <header className="mb-2.5 flex items-baseline justify-between gap-3">
          <WayLink href={`${base}/knowledge/${c.sourceId}`} className="min-w-0 truncate text-[15px] font-[620] text-fg underline-offset-4 hover:underline" title={`Open ${c.sourceName} in the knowledge base`}>
            {c.sourceName}
            {c.page ? <span className="font-normal text-fg-3">, page {c.page}</span> : null}
          </WayLink>
          <Similarity score={c.score} />
        </header>
      )}
      <p className="passage whitespace-pre-line">
        {cut && from > 0 && "… "}
        {shown.map((p, i) => {
          const words = p.text.trimEnd();
          const gap = i < shown.length - 1 ? p.text.slice(words.length) : "";
          return (
            <span key={i}>
              {p.marked ? <mark className="mark">{words}</mark> : words}
              {gap}
            </span>
          );
        })}
        {cut && to < parts.length && " …"}
      </p>
      {(cut || whole) && (
        <button type="button" onClick={() => setWhole((v) => !v)} className="mt-2.5 text-sm font-[600] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
          {whole ? "Show less" : "Show the whole passage"}
        </button>
      )}
      {/* On the sheet's edge: where the thread from the answer arrives. */}
      {!bare && (
        <Knot tone="brand" filled data-thread-to={n} className="absolute -left-3.5 top-3.5 z-10 size-7 text-sm">
          {n}
        </Knot>
      )}
    </article>
  );
}

/** A passage the assistant was given and left out: one line that opens. */
function Unused({ n, citation: c }: { n: number; citation: ChatCitation }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-2.5 py-2.5 text-left text-[15px] text-fg-2 hover:text-fg">
        <span className="w-4 shrink-0 tabular-nums text-fg-3">{n}</span>
        <span className="min-w-0 flex-1 truncate">
          {c.sourceName}
          {c.page ? `, page ${c.page}` : ""}
        </span>
        <Similarity score={c.score} />
        <ChevronDown className={cn("size-4 shrink-0 text-fg-3 transition-transform", open && "rotate-180")} strokeWidth={2} aria-hidden />
      </button>
      {open && <p className="passage whitespace-pre-line pb-4 pl-[1.625rem] text-sm text-fg-2">{c.content ?? c.excerpt}</p>}
    </li>
  );
}

/** How close the passage is to the question, between 0 and 1. */
function Similarity({ score }: { score: number }) {
  return (
    <span className="shrink-0 text-[13px] tabular-nums text-fg-3" title="Cosine similarity between the question and this passage">
      Similarity {score.toFixed(2)}
    </span>
  );
}

function MessageRow({
  msg,
  base,
  chatbot,
  active,
  conversationId,
  onOpen,
}: {
  msg: Msg;
  base: string;
  chatbot: Look & { name: string };
  active: boolean;
  conversationId: string | null;
  onOpen: () => void;
}) {
  // Where there is no evidence pane, a source opens right under its answer.
  const [inline, setInline] = useState<number | null>(null);

  if (msg.role === "system") {
    // The content of a handoff notice is the reason the assistant gave, if any.
    const reason = msg.content && !/[.!?]$/.test(msg.content) ? `${msg.content}.` : msg.content;
    return (
      <p className="mx-auto max-w-xl rounded-3xl bg-human px-5 py-3 text-center text-base leading-relaxed text-human-fg shadow-soft">
        <strong className="font-[650]">Handed over to a person.</strong> {reason}{" "}
        {conversationId && (
          <WayLink href={`${base}/inbox/${conversationId}`} className="whitespace-nowrap font-[620] underline underline-offset-4">
            Answer it in the inbox
          </WayLink>
        )}
      </p>
    );
  }

  if (msg.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[min(38rem,85%)] whitespace-pre-wrap rounded-3xl rounded-br-md bg-bubble px-[1.125rem] py-2.5 text-base leading-relaxed text-bubble-fg shadow-soft [overflow-wrap:anywhere]">{msg.content}</div>
      </div>
    );
  }

  // An answer that failed has nothing to cite, whatever was retrieved for it.
  const citations = msg.error ? [] : (msg.citations ?? []);
  const cited = citedNumbers(msg.content, citations.length);
  const opens = citations.length > 0 && !msg.streaming;
  const thinking = msg.streaming && !msg.content;

  return (
    <div className="flex items-start gap-3">
      <ChatbotPicture {...chatbot} className={cn("size-10 shadow-soft", thinking && "thinking")} />
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <div
          className={cn(
            "max-w-[min(40rem,100%)] rounded-3xl rounded-tl-md px-[1.125rem] py-2.5 text-base leading-relaxed shadow-soft [overflow-wrap:anywhere]",
            msg.error ? "bg-danger-soft text-danger-text" : "bg-bg text-fg",
          )}
        >
          {thinking ? (
            <span className="flex gap-1.5 py-2" aria-label="Thinking">
              <span className="typing-dot size-2 rounded-full bg-brand" />
              <span className="typing-dot size-2 rounded-full bg-brand" />
              <span className="typing-dot size-2 rounded-full bg-brand" />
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
        {opens && (
          <div className="mt-2 flex w-full flex-col items-start gap-1.5">
            {cited.map((n) => {
              const c = citations[n - 1];
              return (
                <div key={n} className="max-w-full">
                  <button
                    type="button"
                    onClick={() => {
                      onOpen();
                      setInline((v) => (v === n ? null : n));
                    }}
                    className={cn(
                      "relative flex max-w-full items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-sm font-[520] shadow-soft transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                      active ? "bg-brand text-brand-fg" : "bg-bg text-fg hover:bg-brand-soft hover:text-brand-text",
                    )}
                  >
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-[700] tabular-nums", active ? "bg-brand-fg text-brand" : "bg-brand text-brand-fg")}>{n}</span>
                    <span className="truncate">
                      {c.sourceName}
                      {c.page ? `, page ${c.page}` : ""}
                    </span>
                    {/* Where this citation's thread leaves the chip: its right edge. */}
                    {active && <span data-thread-from={n} className="absolute right-0 top-1/2 size-0" aria-hidden />}
                  </button>
                  {inline === n && <PassageSheet n={n} citation={c} answer={msg.content} base={base} bare className="mb-2 mt-2 border-l-4 border-brand lg:hidden" />}
                </div>
              );
            })}
            {cited.length === 0 && !active && (
              <button type="button" onClick={onOpen} className="hidden rounded-full bg-bg px-3 py-1 text-sm font-[520] text-fg-2 shadow-soft transition-colors hover:text-brand-text lg:block">
                Show what it read
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
