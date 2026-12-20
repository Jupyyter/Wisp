"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Headset } from "lucide-react";
import { replyAsAgent, setConversationStatus } from "@/lib/actions";
import { CustomerAvatar } from "@/components/app/customer-avatar";
import { Pane, PaneBar } from "@/components/app/panes";
import { WayLink } from "@/components/app/way";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/time";
import type { Citation } from "@/lib/db/schema";
import { citedNumbers, cn, quoted, renderMarkdownLite } from "@/lib/utils";

type Conversation = { id: string; title: string | null; status: string; channel: string; visitorId: string | null; createdAt: string };
type Message = { id: string; role: string; content: string; citations: Citation[]; createdAt: string };

const channelNames: Record<string, string> = { widget: "Website chat", api: "API", playground: "Playground" };

/**
 * One conversation: the inbox's right pane, as a chat. The customer is on the
 * left; everything said for the business is on the right, in the chatbot's
 * colour or, when a person wrote it, in yellow. The title and its controls
 * stay at the top and the reply box at the foot.
 * (New messages arrive because the list beside it refreshes the page.)
 */
export function ConversationView({
  base,
  chatbot,
  conversation,
  messages,
  className,
}: {
  base: string;
  chatbot: Look & { name: string };
  conversation: Conversation;
  messages: Message[];
  className?: string;
}) {
  const router = useRouter();
  const status = useSearchParams().get("status");
  const [pending, start] = useTransition();
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);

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
        router.refresh();
      }
    });
  }

  const last = messages[messages.length - 1];
  const closed = conversation.status === "closed";
  const waiting = conversation.status === "handoff";
  const visitor = conversation.visitorId ?? conversation.id;

  return (
    <Pane className={cn("flex-1", className)} aria-label="Conversation">
      <PaneBar className="flex-wrap justify-between gap-y-2">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <WayLink
            href={status ? `${base}?status=${status}` : base}
            aria-label="All conversations"
            className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-xl text-fg-2 hover:bg-surface-3 lg:hidden"
          >
            <ArrowLeft className="size-5" strokeWidth={2} />
          </WayLink>
          <CustomerAvatar seed={visitor} channel={conversation.channel} className="hidden sm:flex" />
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-[640] leading-snug tracking-[-0.01em] text-fg">{conversation.title ?? "Untitled conversation"}</h2>
            <p className="truncate text-sm text-fg-3">
              {channelNames[conversation.channel] ?? conversation.channel}
              {conversation.visitorId && `, visitor ${conversation.visitorId.slice(0, 6)}`}, started <LocalTime value={conversation.createdAt} />
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <StatusControls id={conversation.id} status={conversation.status} />
        </div>
      </PaneBar>

      <div className="wallpaper inside flex min-h-0 flex-1 flex-col">
        <div ref={transcript} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-6 sm:px-5 xl:px-7">
          <ol className="space-y-5">
            {messages.map((m, i) => (
              <Fragment key={m.id}>
                {m.role === "agent" && !messages.slice(0, i).some((e) => e.role === "agent") && <Event tone="human">A person took over here</Event>}
                <Said message={m} chatbot={chatbot} visitor={visitor} channel={conversation.channel} />
              </Fragment>
            ))}

            {/* Who has the conversation now. */}
            {messages.length > 0 && (
              <Event tone={closed ? "neutral" : waiting ? "human" : "brand"}>
                {closed
                  ? "Closed. Reopen it to write again."
                  : waiting
                    ? last?.role === "agent"
                      ? `With your team. ${chatbot.name} stays quiet until you hand the conversation back.`
                      : `Waiting for a reply from your team. ${chatbot.name} stays quiet meanwhile.`
                    : `${chatbot.name} is answering. Reply to take over.`}
              </Event>
            )}
          </ol>
        </div>
      </div>

      {!closed && (
        <div className="shrink-0 border-t border-line p-3 md:p-4">
          <div className="flex items-end gap-2.5">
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
              placeholder="Write a reply. The customer sees it in the chat."
              aria-label="Reply as a person"
              className={cn(fieldClass, "min-h-12 flex-1 resize-none py-3 leading-normal")}
            />
            <Button variant="human" onClick={send} loading={pending} disabled={!reply.trim()} className="h-12 max-sm:w-12 max-sm:px-0">
              {!pending && <Headset className="size-[18px]" />} <span className="max-sm:sr-only">Reply</span>
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-danger-text">{error}</p>}
        </div>
      )}
    </Pane>
  );
}

/** Something that happened, between the messages. */
function Event({ tone, children }: { tone: "human" | "brand" | "neutral"; children: React.ReactNode }) {
  return (
    <li className="flex justify-center px-4">
      <p
        className={cn(
          "max-w-xl rounded-full px-4 py-1.5 text-center text-[15px] font-[560] leading-snug shadow-soft",
          tone === "human" ? "bg-human text-human-fg" : tone === "brand" ? "bg-bg text-brand-text" : "bg-bg text-fg-2",
        )}
      >
        {children}
      </p>
    </li>
  );
}

/** One message: the customer's on the left, the chatbot's and the team's on the right, each with its picture. */
function Said({ message: m, chatbot, visitor, channel }: { message: Message; chatbot: Look & { name: string }; visitor: string; channel: string }) {
  const customer = m.role === "user";
  const person = m.role === "agent";
  // Beside its picture is what was said; what belongs to it is below, in line with the bubble.
  const inset = customer ? "ml-[2.875rem] items-start" : "mr-[2.875rem] items-end";
  return (
    <li>
      <div className={cn("flex items-end gap-2.5", !customer && "flex-row-reverse")}>
        {customer ? (
          <CustomerAvatar seed={visitor} channel={channel} className="size-9" />
        ) : person ? (
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-human text-human-fg shadow-soft">
            <Headset className="size-[18px]" strokeWidth={2.25} />
          </span>
        ) : (
          <ChatbotPicture {...chatbot} className="size-9 shadow-soft" />
        )}
        <div
          className={cn(
            "min-w-0 max-w-[min(38rem,80%)] rounded-3xl px-[1.125rem] py-2.5 text-base leading-relaxed shadow-soft [overflow-wrap:anywhere] xl:max-w-[min(40rem,72%)]",
            customer ? "rounded-bl-md bg-bg text-fg" : person ? "rounded-br-md bg-human-soft text-fg" : "on-bubble rounded-br-md bg-bubble text-bubble-fg",
          )}
        >
          {customer ? (
            <span className="whitespace-pre-wrap">{m.content}</span>
          ) : (
            <div className="prose-chat" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(m.content) }} />
          )}
        </div>
      </div>
      <div className={cn("flex flex-col", inset)}>
        {m.citations.length > 0 && <Cited content={m.content} citations={m.citations} />}
        <p className="mt-1.5 flex items-baseline gap-2 px-1.5 text-[13px] leading-none text-fg-2">
          <span className="font-[620]">{person ? "Your team" : customer ? "Customer" : chatbot.name}</span>
          <LocalTime value={m.createdAt} />
        </p>
      </div>
    </li>
  );
}

/** The passages an answer cites; each opens to show the text it was taken from. */
function Cited({ content, citations }: { content: string; citations: Citation[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const cited = citedNumbers(content, citations.length);
  if (cited.length === 0) return null;
  const shown = open ? citations[open - 1] : null;
  return (
    <>
      <div className="mt-2 flex flex-wrap justify-end gap-1.5">
        {cited.map((n) => {
          const c = citations[n - 1];
          const on = open === n;
          return (
            <button
              key={n}
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? null : n)}
              className={cn(
                "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-[520] shadow-soft transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                on ? "bg-brand text-brand-fg" : "bg-bg text-fg hover:bg-brand-soft hover:text-brand-text",
              )}
            >
              <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-[700] tabular-nums", on ? "bg-brand-fg text-brand" : "bg-brand text-brand-fg")}>{n}</span>
              <span className="max-w-64 truncate">
                {c.sourceName}
                {c.page ? `, p. ${c.page}` : ""}
              </span>
            </button>
          );
        })}
      </div>
      {shown && (
        <blockquote className="sheet mt-2.5 max-w-xl border-l-4 border-brand px-5 py-4">
          <p className="passage">{quoted(shown.excerpt)}</p>
        </blockquote>
      )}
    </>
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
    <>
      {status !== "open" && (
        <Button size="sm" variant="outline" onClick={() => set("open")} loading={pending}>
          {status === "closed" ? "Reopen" : "Hand back"}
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
    </>
  );
}
