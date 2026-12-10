"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Headset, UserRound } from "lucide-react";
import { replyAsAgent, setConversationStatus } from "@/lib/actions";
import { ConversationStatus } from "@/components/app/conversation-status";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { Knot } from "@/components/ui/knot";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";
import type { Citation } from "@/lib/db/schema";
import { citedNumbers, cn, renderMarkdownLite } from "@/lib/utils";

type Conversation = { id: string; title: string | null; status: string; channel: string; visitorId: string | null; createdAt: string };
type Message = { id: string; role: string; content: string; citations: Citation[]; createdAt: string };

/** Who holds the conversation after a given message. */
type Holder = "bot" | "human";

const channelNames: Record<string, string> = { widget: "Widget", api: "API", playground: "Playground" };
const lineColor: Record<Holder, string> = { bot: "var(--brand)", human: "var(--human)" };

/**
 * Walks the transcript and notes who holds the conversation before and after
 * each message. The thread changes colour where it changes hands: iris while
 * the assistant answers, ember from the first reply written by a person.
 */
function withHolders(messages: Message[]) {
  const rows: { m: Message; before: Holder; after: Holder; joined: boolean }[] = [];
  let holder: Holder = "bot";
  for (const m of messages) {
    const before = holder;
    if (m.role === "agent") holder = "human";
    else if (m.role === "assistant") holder = "bot";
    rows.push({ m, before, after: holder, joined: m.role === "agent" && before === "bot" });
  }
  return { rows, holder };
}

export function ConversationView({ conversation, messages }: { conversation: Conversation; messages: Message[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Keep the transcript fresh while the conversation is live.
  useEffect(() => {
    if (conversation.status === "closed") return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [conversation.status, router]);

  // Open on the latest message, and follow new ones as they arrive, unless the
  // reader has scrolled up to look at something earlier.
  const transcript = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);
  useEffect(() => {
    const el = transcript.current;
    if (!el) return;
    const wasAtEnd = lastHeight.current === 0 || lastHeight.current - el.scrollTop - el.clientHeight < 80;
    if (wasAtEnd) el.scrollTop = el.scrollHeight;
    lastHeight.current = el.scrollHeight;
  }, [messages.length, conversation.status]);

  function send() {
    const text = reply.trim();
    if (!text) return;
    start(async () => {
      const res = await replyAsAgent(conversation.id, text);
      if (!res.ok) setError(res.error);
      else {
        setReply("");
        setError(null);
        toast.success("Reply sent", "The customer sees it in the widget.");
        router.refresh();
      }
    });
  }

  const { rows, holder } = withHolders(messages);
  const last = messages[messages.length - 1];
  const closed = conversation.status === "closed";
  const waiting = conversation.status === "handoff";
  const tail: Holder = waiting ? "human" : "bot";

  // Sources the answers in this thread actually point at (not everything that was retrieved).
  const sources = Array.from(
    new Map(
      messages
        .flatMap((m) => citedNumbers(m.content, m.citations.length).map((n) => m.citations[n - 1]))
        .map((c) => [c.sourceId, c]),
    ).values(),
  );

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-3">
      <div className="flex h-[calc(100dvh-11.5rem)] min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface lg:col-span-2">
        <div className="border-b border-line px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <h1 className="truncate text-lg font-semibold tracking-[-0.01em] text-fg">{conversation.title ?? "Untitled conversation"}</h1>
            <span className="shrink-0">
              <ConversationStatus status={conversation.status} />
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-[13px] text-fg-3">
              {channelNames[conversation.channel] ?? conversation.channel}, {conversation.visitorId ? `visitor ${conversation.visitorId.slice(0, 8)}` : "dashboard"}, started{" "}
              <LocalTime value={conversation.createdAt} />
            </p>
            <StatusControls id={conversation.id} status={conversation.status} />
          </div>
        </div>

        <div ref={transcript} className="flex-1 overflow-y-auto px-6 py-6">
          <ol className="thread">
            {rows.map(({ m, before, after, joined }, i) => (
              <li key={m.id} style={{ "--in": lineColor[before], "--out": lineColor[i === rows.length - 1 ? (closed ? after : tail) : after] } as React.CSSProperties}>
                <Speaker role={m.role} />
                <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2.5 text-[13px]">
                  <span className={cn("font-semibold", m.role === "agent" ? "text-human-text" : m.role === "assistant" ? "text-brand-text" : "text-fg")}>
                    {m.role === "agent" ? "Team member" : m.role === "assistant" ? "Assistant" : "Customer"}
                  </span>
                  <LocalTime value={m.createdAt} className="text-fg-3" />
                  {joined && <span className="font-[550] text-human-text">A person took over here</span>}
                </div>
                <div
                  className={cn(
                    "w-fit max-w-[44rem] rounded-2xl px-4 py-3 text-[15px] leading-relaxed text-fg",
                    m.role === "agent" ? "bg-human-soft" : m.role === "assistant" ? "bg-brand-soft/70" : "bg-surface-2",
                  )}
                >
                  {m.role === "user" ? (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  ) : (
                    <div className="prose-chat" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(m.content) }} />
                  )}
                </div>
                {m.citations.length > 0 && <Cited content={m.content} citations={m.citations} />}
              </li>
            ))}

            {/* Where the thread stands now. */}
            {messages.length > 0 && (
              <li style={{ "--in": closed ? lineColor[holder] : lineColor[tail] } as React.CSSProperties}>
                <Knot tone={closed ? "neutral" : waiting ? "human" : "brand"} filled={closed} className={cn("knot", !closed && "bg-surface")}>
                  {!closed && <span className={cn("size-1.5 animate-pulse rounded-full", waiting ? "bg-human" : "bg-brand")} />}
                </Knot>
                <p className={cn("pt-0.5 text-sm", closed ? "text-fg-3" : waiting ? "font-[550] text-human-text" : "font-[550] text-brand-text")}>
                  {closed
                    ? "Closed."
                    : waiting
                      ? last?.role === "agent"
                        ? "With your team. The assistant stays silent until you hand it back."
                        : "Waiting for a reply from your team."
                      : "The assistant is answering."}
                </p>
              </li>
            )}
          </ol>
        </div>

        <div className="border-t border-line p-3.5">
          {closed ? (
            <p className="px-2 py-1.5 text-sm text-fg-3">This conversation is closed. Reopen it to reply.</p>
          ) : (
            <div className="flex items-end gap-2">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
                placeholder="Write a reply…"
                aria-label="Reply as a human agent"
                className={cn(fieldClass, "min-h-11 flex-1 resize-none rounded-2xl px-4 py-2.5 text-[15px] focus:border-human focus:ring-human-line")}
              />
              <Button variant="human" onClick={send} loading={pending} disabled={!reply.trim()}>
                {!pending && <Headset className="size-4" />} Reply
              </Button>
            </div>
          )}
          {!closed && !error && <p className="mt-2 px-2 text-[13px] text-fg-3">You reply as a human agent. The customer sees it in the widget.</p>}
          {error && <p className="mt-2 px-2 text-[13px] text-danger-text">{error}</p>}
        </div>
      </div>

      <aside className="min-w-0 space-y-8 lg:pt-1">
        <section>
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">How handoff works</h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-3">
            When the bot calls <code className="code-inline">request_human</code> (or the customer asks for a person), the conversation is marked <em>Needs a human</em>,
            the team is emailed and the bot stops answering. Replies you write here appear in the customer&apos;s widget within a few seconds. Use{" "}
            <strong className="font-[550] text-fg-2">Hand back to bot</strong> when you&apos;re done.
          </p>
          <ul className="mt-4 space-y-2 text-[13px] text-fg-2">
            <li className="flex items-center gap-2.5">
              <span className="h-[1.5px] w-6 rounded-full bg-brand" aria-hidden /> The assistant holds the conversation
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-[1.5px] w-6 rounded-full bg-human" aria-hidden /> A person holds it
            </li>
          </ul>
        </section>
        <section>
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">Citations in this thread</h2>
          <ul className="mt-3 space-y-2">
            {sources.map((c) => (
              <li key={c.sourceId} className="flex items-center gap-2.5 text-sm text-fg-2">
                <span className="size-1.5 shrink-0 rounded-full border-[1.5px] border-brand" aria-hidden />
                <span className="truncate" title={c.sourceName}>
                  {c.sourceName}
                </span>
              </li>
            ))}
            {sources.length === 0 && <li className="text-sm text-fg-3">None yet.</li>}
          </ul>
        </section>
      </aside>
    </div>
  );
}

/** The knot that marks who is speaking: customer, assistant or a person on the team. */
function Speaker({ role }: { role: string }) {
  if (role === "agent")
    return (
      <Knot tone="human" filled className="knot" title="Team member">
        <Headset className="size-3" strokeWidth={2.25} />
      </Knot>
    );
  if (role === "assistant")
    return (
      <Knot tone="brand" filled className="knot" title="Assistant">
        <Mark className="size-3.5" />
      </Knot>
    );
  return (
    <Knot tone="neutral" className="knot bg-surface" title="Customer">
      <UserRound className="size-3" strokeWidth={2.25} />
    </Knot>
  );
}

/** The passages an answer cites; each opens to show the text it was taken from. */
function Cited({ content, citations }: { content: string; citations: Citation[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const cited = citedNumbers(content, citations.length);
  if (cited.length === 0) {
    return (
      <p className="mt-2 text-[13px] text-fg-3">
        {citations.length} passage{citations.length > 1 ? "s" : ""} retrieved, none cited
      </p>
    );
  }
  const shown = open ? citations[open - 1] : null;
  return (
    <div className="mt-2 max-w-[44rem]">
      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
        {cited.map((n) => {
          const c = citations[n - 1];
          return (
            <button
              key={n}
              type="button"
              aria-expanded={open === n}
              onClick={() => setOpen(open === n ? null : n)}
              className="flex items-center gap-1.5 rounded-full text-[13px] text-fg-2 transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
            >
              <Knot tone="brand" filled={open === n} className="size-5 text-[10px]">
                {n}
              </Knot>
              <span className="max-w-64 truncate">
                {c.sourceName}
                {c.page ? `, p. ${c.page}` : ""}
              </span>
            </button>
          );
        })}
      </div>
      {shown && (
        <blockquote className="mt-2.5 border-l-[1.5px] border-brand pl-4">
          <p className="passage text-sm">{shown.excerpt}…</p>
          <footer className="mt-1.5 text-xs text-fg-3">
            {shown.sourceName}
            {shown.page ? `, page ${shown.page}` : ""}, similarity <span className="tabular-nums">{shown.score.toFixed(2)}</span>
          </footer>
        </blockquote>
      )}
    </div>
  );
}

function StatusControls({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (s: "open" | "handoff" | "closed") =>
    start(async () => {
      await setConversationStatus(id, s);
      router.refresh();
    });
  return (
    <div className="-mr-1 flex flex-wrap items-center justify-end gap-1.5">
      {status !== "open" && (
        <Button size="sm" variant="outline" onClick={() => set("open")} loading={pending}>
          Hand back to bot
        </Button>
      )}
      {status === "open" && (
        <Button size="sm" variant="outline" onClick={() => set("handoff")} loading={pending}>
          Take over
        </Button>
      )}
      {status !== "closed" && (
        <Button size="sm" variant="ghost" onClick={() => set("closed")} disabled={pending}>
          Close
        </Button>
      )}
    </div>
  );
}
