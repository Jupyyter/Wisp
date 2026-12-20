import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site-shell";
import { CodeBlock } from "@/components/ui/code-block";
import { Code } from "@/components/ui/input";
import { cn } from "@/lib/utils";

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

event: handoff            # only when it was handed to a person
data: {"reason":"User asked for a human"}

event: done
data: {"messageId":"c91a…"}`;

const conversationExample = `{
  "conversation": { "id": "7f1c…", "status": "handoff" },
  "messages": [
    { "id": "a03d…", "role": "assistant", "content": "Refunds are available within 30 days [1].", "createdAt": "2026-12-05T19:37:10.412Z",
      "citations": [{ "sourceName": "refund-policy.pdf", "page": 2, "score": 0.91, "excerpt": "Refunds are…" }] },
    { "id": "b2e0…", "role": "user", "content": "Can I talk to a person?", "createdAt": "2026-12-05T19:38:34.097Z", "citations": [] },
    { "id": "c91a…", "role": "agent", "content": "Hi, this is Ana from support.", "createdAt": "2026-12-05T19:40:02.511Z", "citations": [] }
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

const link = "font-[600] text-brand-text underline decoration-brand-line decoration-2 underline-offset-4 hover:decoration-brand-text";

export default function DocsPage() {
  return (
    <SiteShell page="docs">
      <main className="space-y-5">
        <div className="px-2 pb-1 pt-4 lg:pt-6">
          <h1 className="display text-[clamp(2.5rem,5vw,4rem)] text-fg">API reference</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-2">Everything the widget does, you can do from your own backend. All endpoints are CORS-enabled.</p>
        </div>

        <Section id="auth" title="Authentication">
          <p>Each chatbot has two kinds of credentials:</p>
          <ul className="mt-4 space-y-3">
            <li className="flex gap-3">
              <span className="mt-[0.65rem] size-2.5 shrink-0 rounded-full bg-brand" />
              <span>
                <strong className="font-[620] text-fg">Public key</strong> (<Code>wsp_pk_…</Code>) is safe to put in HTML. Sent as <Code>X-Bot-Key</Code>, it can chat and
                read its own conversations, nothing else.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-[0.65rem] size-2.5 shrink-0 rounded-full bg-brand" />
              <span>
                <strong className="font-[620] text-fg">API key</strong> (<Code>wsp_sk_…</Code>) is secret. Create it on the chatbot&apos;s{" "}
                <Link href="/app?to=api" className={link}>
                  API page
                </Link>{" "}
                and send it as <Code>Authorization: Bearer</Code>. Only its SHA-256 hash is stored.
              </span>
            </li>
          </ul>
        </Section>

        <Section id="chat" title="Send a message" endpoint="POST /api/v1/chat">
          <p>
            Sends a message and streams the answer. Omit <Code>conversationId</Code> to start a new conversation; reuse the one returned in the <Code>meta</Code>{" "}
            event to continue it.
          </p>
          <CodeBlock className="mt-5" code={chatExample} language="http" title="Request" />
          <p className="mt-6">
            The response is <Code>text/event-stream</Code>:
          </p>
          <CodeBlock className="mt-5" code={streamExample} language="sse" title="Response stream" />
          <p className="mt-6">
            While a conversation is in <em>handoff</em> (a person took over) the chatbot stays silent: you receive <Code>meta</Code>, <Code>handoff</Code> and{" "}
            <Code>done</Code> only. Poll the conversation endpoint for agent replies.
          </p>
        </Section>

        <Section id="conversation" title="Read a conversation" endpoint="GET /api/v1/conversations/:id?after=ISO-8601">
          <p>
            Returns the status and messages, optionally only those created after a timestamp. The widget uses it to pick up human replies. Assistant messages carry
            the passages they were answered from in <Code>citations</Code>, in the order the answer numbers them.
          </p>
          <CodeBlock className="mt-5" code={conversationExample} language="json" title="Response" />
        </Section>

        <Section id="bot" title="Read the chatbot" endpoint="GET /api/v1/bot">
          <p>
            How a chatbot looks and greets: <Code>name</Code>, <Code>image</Code> (the address of its picture, or <Code>null</Code>), <Code>face</Code> (the number of the
            face Wisp draws when there is no picture), <Code>greeting</Code>, <Code>accentColor</Code> and <Code>handoffEnabled</Code>.
          </p>
        </Section>

        <Section id="node" title="Node.js example">
          <CodeBlock code={nodeExample} language="js" title="chat.mjs" />
        </Section>

        <Section id="errors" title="Errors & limits">
          <p>
            Errors are JSON bodies with an <Code>error</Code> field: <Code>400</Code> invalid input, <Code>401</Code> bad key, <Code>404</Code> unknown conversation,{" "}
            <Code>413</Code> payload too large, <Code>429</Code> the monthly message limit of the owner&apos;s plan is reached. Errors that happen mid-stream arrive as an <Code>error</Code> event.
          </p>
        </Section>
      </main>
    </SiteShell>
  );
}

function Section({ id, title, endpoint, children }: { id: string; title: string; endpoint?: string; children: React.ReactNode }) {
  const [method, ...rest] = endpoint?.split(" ") ?? [];
  return (
    <section id={id} className="scroll-mt-5 rounded-4xl bg-bg p-6 text-[17px] leading-[1.65] text-fg-2 shadow-card sm:p-9 xl:px-11">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="title text-[1.75rem] text-fg">{title}</h2>
        {endpoint && (
          <div className="inline-flex max-w-full items-center gap-3 rounded-xl bg-surface-2 p-1.5 pr-4 font-mono text-sm">
            <span className={cn("rounded-lg px-2.5 py-1.5 text-[13px] font-semibold leading-none", method === "GET" ? "bg-ok-soft text-ok-text" : "bg-brand text-brand-fg")}>{method}</span>
            <span className="min-w-0 text-fg [overflow-wrap:anywhere]">{rest.join(" ")}</span>
          </div>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
