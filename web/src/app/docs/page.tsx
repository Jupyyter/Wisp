import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { CodeBlock } from "@/components/ui/code-block";
import { Code } from "@/components/ui/input";

export const metadata: Metadata = { title: "API reference" };

const chatExample = `POST /api/v1/chat
Authorization: Bearer wsp_sk_...        # or  X-Bot-Key: wsp_pk_...
Content-Type: application/json

{ "message": "How do refunds work?", "conversationId": null, "visitorId": "optional-id" }`;

const streamExample = `event: meta
data: {"conversationId":"7f1c…","userMessageId":"b2e0…"}

event: citations
data: [{"chunkId":"…","sourceId":"…","sourceName":"refund-policy.pdf","score":0.91,"excerpt":"Refunds are…","page":2}]

event: delta
data: {"text":"Refunds are available within "}

event: delta
data: {"text":"30 days [1]."}

event: handoff            # only when the bot escalated
data: {"reason":"User asked for a human"}

event: done
data: {"messageId":"c91a…"}`;

const conversationExample = `{
  "conversation": { "id": "7f1c…", "status": "handoff" },
  "messages": [
    { "id": "b2e0…", "role": "user", "content": "Can I talk to a person?", "createdAt": "2026-12-05T19:38:34.097Z" },
    { "id": "c91a…", "role": "agent", "content": "Hi, this is Ana from support.", "createdAt": "2026-12-05T19:40:02.511Z" }
  ]
}`;

const nodeExample = `const res = await fetch("https://wisp.example.com/api/v1/chat", {
  method: "POST",
  headers: {
    "Authorization": "Bearer " + process.env.WISP_API_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ message: "How do refunds work?" }),
});

// The body is text/event-stream: split on blank lines, read "event:" and "data:".
const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  let i;
  while ((i = buffer.indexOf("\\n\\n")) !== -1) {
    const block = buffer.slice(0, i);
    buffer = buffer.slice(i + 2);
    const event = /^event: (.+)$/m.exec(block)?.[1];
    const data = JSON.parse(block.split("\\n").find((l) => l.startsWith("data:")).slice(5));
    if (event === "delta") process.stdout.write(data.text);
  }
}`;

const toc = [
  ["auth", "Authentication"],
  ["chat", "Send a message"],
  ["conversation", "Read a conversation"],
  ["bot", "Bot configuration"],
  ["node", "Node.js example"],
  ["errors", "Errors & limits"],
] as const;

export default function DocsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 gap-12 px-5 py-12">
        <aside className="sticky top-24 hidden h-fit w-48 shrink-0 lg:block">
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-3">On this page</div>
          <nav className="mt-3 space-y-1 border-l border-line">
            {toc.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-sm text-fg-2 transition-colors hover:border-brand hover:text-fg">
                {label}
              </a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 max-w-3xl flex-1">
          <h1 className="text-3xl font-semibold tracking-tight text-fg">API reference</h1>
          <p className="mt-2 text-fg-2">Everything the widget does, you can do from your own backend. All endpoints are CORS-enabled.</p>

          <Section id="auth" title="Authentication">
            <p>Two credentials exist per workspace:</p>
            <ul className="mt-3 space-y-2">
              <li className="flex gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                <span>
                  <strong className="text-fg">Public bot key</strong> (<Code>wsp_pk_…</Code>) — safe to put in HTML. Sent as <Code>X-Bot-Key</Code>. It can chat and read
                  its own conversations, nothing else.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                <span>
                  <strong className="text-fg">API key</strong> (<Code>wsp_sk_…</Code>) — secret, created under{" "}
                  <Link href="/app/settings" className="font-medium text-brand-text hover:underline">
                    Settings
                  </Link>
                  . Sent as <Code>Authorization: Bearer</Code>. Keys are stored as SHA-256 hashes.
                </span>
              </li>
            </ul>
          </Section>

          <Section id="chat" title="Send a message" endpoint="POST /api/v1/chat">
            <p>
              Sends a message and streams the answer. Omit <Code>conversationId</Code> to start a new conversation; reuse the one returned in the <Code>meta</Code> event
              to continue it.
            </p>
            <CodeBlock className="mt-4" code={chatExample} language="http" title="Request" />
            <p className="mt-5">
              The response is <Code>text/event-stream</Code>:
            </p>
            <CodeBlock className="mt-4" code={streamExample} language="sse" title="Response stream" />
            <p className="mt-5">
              While a conversation is in <em>handoff</em> (a human agent took over) the bot stays silent: you receive <Code>meta</Code>, <Code>handoff</Code> and{" "}
              <Code>done</Code> only. Poll the conversation endpoint for agent replies.
            </p>
          </Section>

          <Section id="conversation" title="Read a conversation" endpoint="GET /api/v1/conversations/:id?after=ISO-8601">
            <p>Returns the status and messages, optionally only those created after a timestamp. The widget uses it to pick up human replies.</p>
            <CodeBlock className="mt-4" code={conversationExample} language="json" title="Response" />
          </Section>

          <Section id="bot" title="Bot configuration" endpoint="GET /api/v1/bot">
            <p>
              Public widget configuration for a bot key: <Code>name</Code>, <Code>greeting</Code>, <Code>accentColor</Code>, <Code>handoffEnabled</Code>.
            </p>
          </Section>

          <Section id="node" title="Node.js example">
            <CodeBlock code={nodeExample} language="js" title="chat.mjs" />
          </Section>

          <Section id="errors" title="Errors & limits">
            <p>
              Errors are JSON bodies with an <Code>error</Code> field: <Code>400</Code> invalid input, <Code>401</Code> bad key, <Code>404</Code> unknown conversation,{" "}
              <Code>413</Code> payload too large, <Code>429</Code> monthly message quota reached. Errors that happen mid-stream arrive as an <Code>error</Code> event.
            </p>
          </Section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

function Section({ id, title, endpoint, children }: { id: string; title: string; endpoint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-24 text-[15px] leading-relaxed text-fg-2">
      <h2 className="text-xl font-semibold tracking-tight text-fg">{title}</h2>
      {endpoint && (
        <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-surface-2 py-1 pl-1 pr-3 font-mono text-[13px]">
          <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold text-brand-text">{endpoint.split(" ")[0]}</span>
          <span className="truncate text-fg">{endpoint.split(" ").slice(1).join(" ")}</span>
        </div>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}
