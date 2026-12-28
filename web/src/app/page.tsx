import Link from "next/link";
import { Suspense } from "react";
import { ArrowUp, FileText, Globe, Headset, MessageSquare, TextQuote } from "lucide-react";
import { CustomerAvatar } from "@/components/app/customer-avatar";
import { ChatbotPicture } from "@/components/chatbot-picture";
import { HeroScene } from "@/components/hero-scene";
import { CAST, LARCH } from "@/components/landing-cast";
import { PlanCards } from "@/components/plan-cards";
import { SiteShell } from "@/components/site-shell";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { tintOf } from "@/lib/hue";
import { landing } from "@/lib/navigation";
import { currentPerson } from "@/lib/person";
import { cn } from "@/lib/utils";

const CARD = "rounded-4xl bg-bg shadow-card";
const HEADING = "title text-[clamp(1.875rem,3.6vw,3rem)] text-fg";
const LEAD = "text-lg leading-relaxed text-fg-2";

type StartProps = { visitor: string; member: string; className: string; children: React.ReactNode };

/** A button that begins with making an account. Someone who is signed in goes straight to what it says. */
function StartLink({ visitor, member, ...button }: StartProps) {
  return (
    <Suspense fallback={<Link href={visitor} {...button} />}>
      <PersonalLink visitor={visitor} member={member} {...button} />
    </Suspense>
  );
}

async function PersonalLink({ visitor, member, ...button }: StartProps) {
  return <Link href={(await currentPerson()) ? member : visitor} {...button} />;
}

export default function LandingPage() {
  return (
    <SiteShell page="home">
      <main className="space-y-5">
        <div id="start" className="space-y-5">
          {/* The promise, with the cast behind it … */}
          <section className="painted wallpaper relative overflow-hidden rounded-4xl px-6 pt-10 shadow-card sm:px-10 sm:pt-14 xl:px-14 xl:pb-16">
            <h1 className="display max-w-[13ch] text-[clamp(3rem,7vw,6rem)]">Every answer shows its source.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
              Wisp turns your help center, PDFs and docs into a support chatbot for your website. It answers only from what you have written, and brings in a person when it should.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <span data-main-action className="flex">
                <StartLink visitor="/signup" member="/app?new=chatbot" className={buttonClass({ variant: "light", size: "lg" })}>
                  Create your chatbot
                </StartLink>
              </span>
              <span className="text-base">Free to start, no card needed.</span>
            </div>
            <div className="-mx-2 mt-10 flex justify-end gap-3 sm:gap-4 xl:absolute xl:bottom-0 xl:right-10 xl:mt-0 2xl:right-14" aria-hidden>
              {CAST.slice(1).map((look, i) => (
                <span
                  key={look.accentColor}
                  className={cn("group -mb-5 block w-1/4 max-w-32 transition-transform duration-300 hover:-translate-y-2 xl:w-24 2xl:w-36 2xl:max-w-none", ["translate-y-2", "-translate-y-3", "translate-y-4", "-translate-y-1"][i])}
                >
                  <ChatbotPicture {...look} className="aspect-square size-auto w-full shadow-[0_0_0_4px_rgb(255_255_255/0.9)]" />
                </span>
              ))}
            </div>
          </section>

          {/* … and right under it the proof. */}
          <HeroScene />
        </div>

        <section id="how" className="scroll-mt-5 pt-10 lg:pt-14">
          <h2 className={cn(HEADING, "max-w-3xl px-2")}>From a folder of documents to an answer on your site</h2>
          <ol className="mt-7 grid gap-5 xl:grid-cols-3">
            <Step n={1} title="Add what you've written" text="PDFs, web pages, Google Docs or pasted text. Each one is split into passages in a few seconds.">
              <Sources />
            </Step>
            <Step n={2} title="Ask what customers ask" text="The playground shows what it read for every answer, what it used, and what it left out.">
              <Evidence />
            </Step>
            <Step n={3} title="Put it on your website" text="One line of HTML. The chat takes your colour and picture, and follows your light or dark mode.">
              <Snippet />
            </Step>
          </ol>
        </section>

        {/* The handover, as the inbox shows it. */}
        <section id="handover" className="scroll-mt-5 pt-10 lg:pt-14">
          <div className="grid gap-x-12 gap-y-4 px-2 xl:grid-cols-2">
            <h2 className={HEADING}>When it should be a person, it is</h2>
            <p className={cn(LEAD, "xl:pt-1.5")}>
              If your documents don&apos;t have the answer, or someone asks for a human, the conversation goes to your inbox and the team gets an email. Your reply appears in the same
              chat. The assistant stays quiet until you hand it back.
            </p>
          </div>
          <InboxScene />
        </section>

        {/* For whoever has to connect it. */}
        <section id="api" className="scroll-mt-5 pt-10 lg:pt-14">
          <div className={cn(CARD, "grid gap-x-12 gap-y-9 p-6 sm:p-10 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]")}>
            <div>
              <h2 className={HEADING}>Everything the chat does, your code can do</h2>
              <p className={cn(LEAD, "mt-4")}>The chat is a client of a public API: ask a question, get the citations first, then the answer as it is written.</p>
              <dl className="mt-7 space-y-3 text-base">
                {[
                  ["Chatbots are kept apart", "Every query is scoped to one chatbot, and people only get in by invite, with a role."],
                  ["Quality is measured", "An eval suite scores retrieval, answers, handovers and speed against your own questions."],
                  ["The chat is light", "20 KB without dependencies, isolated from your page's styles."],
                ].map(([term, text]) => (
                  <div key={term} className="rounded-2xl bg-surface-2 px-5 py-4">
                    <dt className="font-[640] text-fg">{term}</dt>
                    <dd className="mt-0.5 leading-relaxed text-fg-2">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="min-w-0 space-y-4">
              <CodeBlock
                language="bash"
                title="Ask"
                code={`curl -N https://your-wisp.app/api/v1/chat \\
  -H "Authorization: Bearer wsp_sk_..." \\
  -d '{"message":"Can I get a refund after 20 days?"}'`}
              />
              <CodeBlock
                language="sse"
                title="Answer"
                code={`event: citations
data: [{"sourceName":"refund-policy.pdf","page":2,"score":0.82}]

event: delta
data: {"text":"Yes. Annual plans are refunded in full "}

event: delta
data: {"text":"within 30 days of purchase [1]."}

event: done
data: {"messageId":"c91a..."}`}
              />
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-5 pt-10 lg:pt-14">
          <h2 className={cn(HEADING, "px-2")}>One plan for all your chatbots</h2>
          <PlanCards
            className="mt-7"
            actions={{
              free: (
                <StartLink visitor="/signup" member="/app" className={buttonClass({ variant: "outline", size: "lg", className: "w-full" })}>
                  Start free
                </StartLink>
              ),
              pro: (
                <StartLink visitor="/signup?plan=pro" member={landing(null, "pro")} className={buttonClass({ variant: "light", size: "lg", className: "w-full" })}>
                  Choose Pro
                </StartLink>
              ),
            }}
          />
          <p className="mt-5 px-2 text-base text-fg-2">Both come with the website chat, the playground, the inbox and the API.</p>
        </section>
      </main>
    </SiteShell>
  );
}

/* ------------------------------------------------------------------ */
/* Three steps                                                         */
/* ------------------------------------------------------------------ */

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className={cn(CARD, "flex flex-col overflow-hidden")}>
      <div className="wallpaper inside flex h-60 flex-col justify-center overflow-hidden p-5 sm:p-6" aria-hidden>
        {children}
      </div>
      <div className="p-6 sm:p-7">
        <h3 className="title flex items-center gap-3 text-[1.375rem] text-fg">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand text-lg font-[700] text-brand-fg">{n}</span>
          {title}
        </h3>
        <p className="mt-2.5 text-base leading-relaxed text-fg-2">{text}</p>
      </div>
    </li>
  );
}

const TILE = "flex size-9 shrink-0 items-center justify-center rounded-[0.6875rem] text-white [&_svg]:size-[18px]";

function Sources() {
  const rows = [
    { icon: <FileText strokeWidth={2.1} />, hue: 22, name: "refund-policy.pdf", passages: "3 passages" },
    { icon: <Globe strokeWidth={2.1} />, hue: 240, name: "docs.larch.example", passages: "12 passages" },
    { icon: <TextQuote strokeWidth={2.1} />, hue: 310, name: "Holiday hours", passages: null },
  ];
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center gap-3 rounded-2xl bg-bg p-2.5 pr-4 text-[15px] shadow-soft">
          <span className={TILE} style={{ background: tintOf(r.hue) }}>
            {r.icon}
          </span>
          <span className="min-w-0 flex-1 truncate font-[600] text-fg">{r.name}</span>
          {r.passages ? (
            <span className="shrink-0 text-sm text-fg-3">{r.passages}</span>
          ) : (
            <Badge tone="info" dot pulse plain className="text-sm">
              Indexing
            </Badge>
          )}
        </li>
      ))}
    </ul>
  );
}

function Evidence() {
  const rows = [
    { name: "refund-policy.pdf", score: 0.82, used: true },
    { name: "Plans and pricing", score: 0.61, used: true },
    { name: "Holiday hours", score: 0.17, used: false },
  ];
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={r.name} className={cn("flex items-center gap-3 rounded-2xl bg-bg p-2.5 pr-4 text-[15px] shadow-soft", !r.used && "opacity-70")}>
          <span className={cn(TILE, "font-[700]", r.used ? "bg-brand text-brand-fg" : "bg-surface-3 text-fg-2")}>{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate", r.used ? "font-[600] text-fg" : "text-fg-2")}>{r.name}</span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
              <span className={cn("block h-full rounded-full", r.used ? "bg-brand" : "bg-line-strong")} style={{ width: `${r.score * 100}%` }} />
            </span>
          </span>
          <span className="shrink-0 text-sm tabular-nums text-fg-3">{r.used ? r.score : "not used"}</span>
        </li>
      ))}
    </ul>
  );
}

function Snippet() {
  return (
    <div className="relative -mb-6 flex flex-1 flex-col overflow-hidden rounded-t-2xl bg-bg shadow-card">
      <div className="flex h-9 shrink-0 items-center gap-1.5 bg-surface-3 px-3.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 rounded-full bg-line-strong" />
        ))}
        <span className="ml-2 text-[13px] text-fg-3">www.larch.example</span>
      </div>
      <code className="m-3 block rounded-xl bg-code px-4 py-3 font-mono text-[12.5px] leading-6 text-code-fg [overflow-wrap:anywhere]">
        <span className="tok-tag">&lt;script</span> <span className="tok-attr">src</span>=<span className="tok-str">&quot;…/widget.js&quot;</span>{" "}
        <span className="tok-attr">data-bot-key</span>=<span className="tok-str">&quot;wsp_pk_…&quot;</span>
        <span className="tok-tag">&gt;&lt;/script&gt;</span>
      </code>
      <span className="absolute bottom-5 right-4 flex size-14 items-center justify-center rounded-full bg-card text-white shadow-pop">
        <MessageSquare className="size-6" strokeWidth={2} />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The inbox                                                           */
/* ------------------------------------------------------------------ */

const CONVERSATIONS = [
  { title: "Can you move my account?", last: "Thank you, that was quick!", at: "2m", status: "handoff", current: true },
  { title: "Do you offer a student discount?", last: "Assistant: That isn't in what I know", at: "9m", status: "handoff" },
  { title: "How do I add a second domain?", last: "Assistant: Open Settings, then Domains", at: "21m", status: "open" },
  { title: "Where do I find my invoices?", last: "Assistant: Under Billing", at: "1h", status: "open" },
  { title: "Can I change the region later?", last: "Got it, thanks", at: "3h", status: "closed" },
];

function InboxScene() {
  const me = CONVERSATIONS[0].title;
  return (
    <div className="mt-7 grid gap-4 xl:grid-cols-[23rem_minmax(0,1fr)]" aria-hidden>
      <ul className={cn(CARD, "hidden space-y-0.5 p-2 xl:block")}>
        {CONVERSATIONS.map((c) => (
          <li key={c.title} className={cn("flex items-center gap-3.5 rounded-2xl px-3 py-2.5", c.current ? "bg-brand text-brand-fg shadow-soft" : "text-fg")}>
            <CustomerAvatar seed={c.title} channel="widget" status={c.status} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-3">
                <span className={cn("min-w-0 flex-1 truncate text-base", c.status === "closed" ? "font-[480]" : "font-[600]")}>{c.title}</span>
                <span className={cn("shrink-0 text-[13px] tabular-nums", c.current ? "text-brand-fg/90" : "text-fg-3")}>{c.at}</span>
              </span>
              <span className={cn("mt-0.5 line-clamp-1 text-[15px]", c.current ? "text-brand-fg/90" : "text-fg-3")}>{c.last}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="wallpaper inside overflow-hidden rounded-4xl shadow-card">
        <div className="space-y-4 px-4 py-7 sm:px-7">
          <Line picture={<CustomerAvatar seed={me} channel="widget" className="size-9" />}>I lost my old email address. Can you move my account to a new one?</Line>
          <Line right picture={<ChatbotPicture {...LARCH} className="size-9 shadow-soft" />} className="bg-bubble text-bubble-fg">
            I can&apos;t change that myself, so I&apos;ve asked a teammate to join. They&apos;ll reply right here.
          </Line>
          <p className="mx-auto w-fit rounded-full bg-human px-4 py-1.5 text-[15px] font-[600] text-human-fg shadow-soft">Ana took over</p>
          <Line
            right
            picture={
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-human text-human-fg shadow-soft">
                <Headset className="size-[18px]" strokeWidth={2.25} />
              </span>
            }
            className="bg-human-soft"
          >
            Hi! Done. Open the link we just sent to the new address and you&apos;re set.
          </Line>
          <Line picture={<CustomerAvatar seed={me} channel="widget" className="size-9" />}>Thank you, that was quick!</Line>
        </div>
        <div className="flex items-center gap-2.5 border-t border-line bg-bg p-3.5">
          <span className="flex h-12 flex-1 items-center rounded-xl border-[1.5px] border-field bg-surface px-4 text-base text-fg-4">Write a reply</span>
          <span className="flex size-12 items-center justify-center rounded-xl bg-human text-human-fg shadow-soft">
            <ArrowUp className="size-5" strokeWidth={2.25} />
          </span>
        </div>
      </div>
    </div>
  );
}

function Line({ picture, right = false, className, children }: { picture: React.ReactNode; right?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-end gap-2.5", right && "flex-row-reverse")}>
      {picture}
      <p className={cn("max-w-[34rem] rounded-3xl px-[1.125rem] py-2.5 text-base leading-relaxed text-fg shadow-soft", right ? "rounded-br-md" : "rounded-bl-md bg-bg", className)}>{children}</p>
    </div>
  );
}
