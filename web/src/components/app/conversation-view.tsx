"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Bot, Headset, Send, UserRound } from "lucide-react";
import { replyAsAgent, setConversationStatus } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { ConversationStatus } from "@/components/app/conversation-status";
import { toast } from "@/components/ui/toast";
import type { Citation } from "@/lib/db/schema";
import { cn, formatDate, renderMarkdownLite } from "@/lib/utils";

type Conversation = { id: string; title: string | null; status: string; channel: string; visitorId: string | null; createdAt: string };
type Message = { id: string; role: string; content: string; citations: Citation[]; createdAt: string };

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

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="flex h-[calc(100vh-14rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft lg:col-span-2">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold">{conversation.title ?? "Untitled conversation"}</h1>
            <p className="text-xs text-fg-3">
              {conversation.channel} · {conversation.visitorId ? `visitor ${conversation.visitorId.slice(0, 8)}` : "dashboard"} · {formatDate(conversation.createdAt)}
            </p>
          </div>
          <StatusControls id={conversation.id} status={conversation.status} />
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {messages.map((m) => (
            <Row key={m.id} m={m} />
          ))}
        </div>

        <div className="border-t border-line p-3">
          {conversation.status === "closed" ? (
            <p className="px-2 text-sm text-fg-3">This conversation is closed. Reopen it to reply.</p>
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
                placeholder="Reply as a human agent… (the customer sees it in the widget)"
                className="min-h-10 flex-1 resize-none rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-4 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-ring"
              />
              <Button onClick={send} loading={pending} disabled={!reply.trim()}><Send className="size-4" /> Reply</Button>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-danger-text">{error}</p>}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
          <h3 className="text-sm font-semibold">How handoff works</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-fg-3">
            When the bot calls <code className="code-inline">request_human</code> (or the customer asks for a person), the conversation is marked <em>Needs a human</em>,
            the team is emailed and the bot stops answering. Replies you write here appear in the customer&apos;s widget within a few seconds. Use{" "}
            <strong className="font-medium text-fg-2">Hand back to bot</strong> when you&apos;re done.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
          <h3 className="text-sm font-semibold">Citations in this thread</h3>
          <ul className="mt-2 space-y-1.5">
            {Array.from(new Map(messages.flatMap((m) => m.citations).map((c) => [c.sourceId, c])).values()).map((c) => (
              <li key={c.sourceId} className="truncate text-xs text-fg-2">• {c.sourceName}</li>
            ))}
            {messages.every((m) => m.citations.length === 0) && <li className="text-xs text-fg-4">None yet.</li>}
          </ul>
        </div>
      </div>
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
    <div className="flex flex-wrap items-center justify-end gap-2">
      <ConversationStatus status={status} />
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

function Row({ m }: { m: Message }) {
  const isUser = m.role === "user";
  const isAgent = m.role === "agent";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-surface-3 text-fg-2" : isAgent ? "bg-ok-soft text-ok-text" : "bg-brand-soft text-brand-text",
        )}
        title={m.role}
      >
        {isUser ? <UserRound className="size-3.5" /> : isAgent ? <Headset className="size-3.5" /> : <Bot className="size-3.5" />}
      </span>
      <div className="max-w-[80%]">
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
            isUser ? "rounded-tr-md bg-brand text-brand-fg" : isAgent ? "rounded-tl-md bg-ok-soft text-fg ring-1 ring-inset ring-ok-line" : "rounded-tl-md border border-line bg-surface-2 text-fg",
          )}
        >
          {isUser ? m.content : <div className="prose-chat" dangerouslySetInnerHTML={{ __html: renderMarkdownLite(m.content) }} />}
        </div>
        <div className={cn("mt-1 text-[10px] text-fg-4", isUser && "text-right")}>
          {isAgent ? "agent · " : ""}{formatDate(m.createdAt)}
          {m.citations.length > 0 && ` · ${m.citations.length} citation${m.citations.length > 1 ? "s" : ""}`}
        </div>
      </div>
    </div>
  );
}
