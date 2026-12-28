"use client";

import { useState } from "react";
import { FileText, Headset } from "lucide-react";
import { ChatbotPicture } from "@/components/chatbot-picture";
import { LARCH } from "@/components/landing-cast";
import { Knot } from "@/components/ui/knot";
import { ThreadLink } from "@/components/ui/thread";
import { cn } from "@/lib/utils";

type Line = "annual" | "time";

type Scene = {
  question: string;
  /** What the chip that asks it says. */
  ask: string;
  answer: React.ReactNode;
  /** The sentence of the document the answer rests on… */
  source?: Line;
  /** …or the person who takes over when the document can't help. */
  person?: string;
};

/** The ring that stands for [1] in an answer. */
const One = () => (
  <span className="cite">
    <i>[</i>1<i>]</i>
  </span>
);

const SCENES: Scene[] = [
  {
    ask: "Can I get a refund?",
    question: "Can I get a refund after 20 days?",
    answer: (
      <>
        Yes. Annual plans are refunded in full within <strong>30 days</strong> of purchase <One />.
      </>
    ),
    source: "annual",
  },
  {
    ask: "How long does it take?",
    question: "How long until the money is back?",
    answer: (
      <>
        Usually <strong>5 to 7 business days</strong>, to the card you paid with <One />.
      </>
    ),
    source: "time",
  },
  {
    ask: "I was charged twice",
    question: "I was charged twice. Can you fix that?",
    answer: "I can't see payments, so I've asked a teammate to join. They'll reply right here.",
    person: "Hi, Ana here. I can see both charges. The second one is on its way back to you.",
  },
];

const at = (seconds: number) => ({ "--at": `${seconds}s` }) as React.CSSProperties;

/**
 * The landing page's exhibit: the widget and the document it answers from.
 * Asking a question plays what happens: the answer arrives, a line is drawn to
 * the sentence it came from, and the sentence is marked. One question isn't in
 * the document, and a person takes over. The first one plays on load; with
 * reduced motion everything is simply there.
 */
export function HeroScene() {
  const [play, setPlay] = useState({ scene: 0, run: 0 });
  const s = SCENES[play.scene];
  // The opening waits for the eye to arrive; after a click everything is quicker.
  const t = play.run === 0 ? { q: 0.3, a: 0.9, line: 1.5, mark: 2.3 } : { q: 0, a: 0.35, line: 0.7, mark: 1.4 };

  return (
    <div className="wallpaper inside relative grid overflow-hidden rounded-4xl px-4 pt-5 shadow-card sm:px-8 sm:pt-8 xl:h-[35rem] xl:grid-cols-[25rem_minmax(0,1fr)] xl:gap-x-24 xl:px-12 xl:pt-12">
      {s.source && (
        <>
          <ThreadLink key={`across-${play.run}`} from='[data-scene="chip"]' to='[data-scene="sentence"]' route="reach" animate delay={t.line} className="z-20 hidden text-brand xl:block" />
          <ThreadLink key={`down-${play.run}`} from='[data-scene="knot"]' to='[data-scene="sentence"]' route="side" animate delay={t.line} className="z-20 text-brand xl:hidden" />
        </>
      )}

      {/* The widget, as a visitor sees it */}
      <div data-thread-clip className="relative z-10 flex min-h-[25rem] w-full max-w-[25rem] flex-col self-start overflow-hidden rounded-[20px] bg-sheet text-fg shadow-pop xl:min-h-[27rem]">
        <div className="flex items-center gap-3 bg-card px-4 py-3.5 text-white">
          <ChatbotPicture {...LARCH} on="accent" className="size-10" />
          <span>
            <span className="block text-[15px] font-[650] leading-tight">Larch Assistant</span>
            <span className="mt-0.5 block text-[13px] leading-tight">Online</span>
          </span>
        </div>

        <div key={play.run} className="flex-1 space-y-3 px-4 py-4 text-[15px] leading-normal" aria-live="polite">
          <div className="scene-step ml-auto w-fit max-w-[88%] rounded-[18px] rounded-br-[6px] bg-card px-3.5 py-2.5 text-white" style={at(t.q)}>
            {s.question}
          </div>
          <div className="scene-step" style={at(t.a)}>
            <div className="w-fit max-w-[92%] rounded-[18px] rounded-bl-[6px] bg-surface-2 px-3.5 py-2.5 dark:bg-surface-3 [&_strong]:font-[650]">{s.answer}</div>
            {s.source && (
              <div className="mt-2 flex items-center gap-1.5 pl-1 text-sm text-fg-2">
                <Knot tone="brand" filled data-scene="knot" className="size-5 text-[10px]">
                  1
                </Knot>
                refund-policy.pdf, page 2
                <span data-scene="chip" className="ml-0.5 size-1 rounded-full bg-brand" aria-hidden />
              </div>
            )}
          </div>
          {s.person && (
            <div className="scene-step" style={at(t.a + 1.3)}>
              <div className="mb-1.5 flex items-center gap-2 text-sm font-[650] text-human-text">
                <Knot tone="human" filled className="size-5">
                  <Headset className="size-3" strokeWidth={2.5} />
                </Knot>
                Ana, from the team
              </div>
              <div className="w-fit max-w-[92%] rounded-[18px] rounded-tl-[6px] bg-human-soft px-3.5 py-2.5">{s.person}</div>
            </div>
          )}
        </div>

        {/* Where the widget has its input: the questions to try. */}
        <div className="flex flex-wrap gap-2 border-t border-line px-3.5 py-3.5" role="group" aria-label="Ask the chatbot">
          {SCENES.map((x, i) => (
            <button
              key={x.ask}
              type="button"
              aria-pressed={i === play.scene}
              onClick={() => setPlay((p) => ({ scene: i, run: p.run + 1 }))}
              className={cn(
                "h-10 rounded-full border-[1.5px] px-4 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                i === play.scene ? "border-brand bg-brand font-[620] text-brand-fg" : "border-line-strong font-[520] text-fg hover:border-brand hover:bg-brand-soft hover:text-brand-text",
              )}
            >
              {x.ask}
            </button>
          ))}
        </div>
      </div>

      {/* The page it answers from. It lies partly outside the frame, like any page on a desk. */}
      <div className={cn("relative mt-12 h-[19rem] transition-opacity duration-500 xl:-mt-2 xl:h-[40rem]", !s.source && "opacity-45")}>
        <figure className="sheet absolute inset-x-0 top-0 h-[40rem] px-6 pt-5 sm:px-10 sm:pt-7">
          <figcaption className="flex items-center justify-between gap-3 border-b border-line pb-3 text-sm text-fg-3">
            <span className="flex min-w-0 items-center gap-2 font-[600] text-fg-2">
              <FileText className="size-4 shrink-0" strokeWidth={2} aria-hidden /> <span className="truncate">refund-policy.pdf</span>
            </span>
            <span className="shrink-0">page 2</span>
          </figcaption>
          <div key={play.run} className="passage mt-6 space-y-4 text-[1.0625rem] leading-[1.65] sm:text-lg sm:leading-[1.65]">
            <p className="text-xl font-semibold sm:text-2xl">Refunds</p>
            <p className="relative">
              <Sentence on={s.source === "annual"} delay={t.mark}>
                Annual plans can be refunded in full within 30 days of purchase.
              </Sentence>{" "}
              Monthly plans can be refunded within 14 days. Add-ons follow the plan they belong to.
            </p>
            <p className="relative">
              <Sentence on={s.source === "time"} delay={t.mark}>
                Refunds are issued to the original payment method and usually appear within 5 to 7 business days.
              </Sentence>{" "}
              Some banks take longer to show them.
            </p>
            <p className="pt-2 text-xl font-semibold sm:text-2xl">How to ask for one</p>
            <p>Write to billing@larch.example with your invoice number, or open Billing and choose Request a refund next to the invoice.</p>
          </div>
        </figure>
      </div>
    </div>
  );
}

/** A sentence of the document; when the answer rests on it, the line from the chat arrives at its ring and it is marked. */
function Sentence({ on, delay, children }: { on: boolean; delay: number; children: React.ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <>
      <span data-scene="sentence" className="absolute -left-6 top-[0.65em] z-10 size-3.5 -translate-x-1/2 rounded-full border-[2.5px] border-brand bg-sheet sm:-left-10" aria-hidden />
      <span className="mark-sweep" style={at(delay)}>
        {children}
      </span>
    </>
  );
}
