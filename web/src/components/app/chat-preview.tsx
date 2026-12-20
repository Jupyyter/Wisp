import { ArrowUp, MessageSquare, X } from "lucide-react";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { readableOn } from "@/lib/readable-on";

/**
 * A still of the chat as visitors see it, in the corner of somebody's website:
 * its header, the greeting, a visitor's message and the button that opens it.
 * It mirrors src/widget/styles.ts.
 */
export function ChatPreview({ image, face, accentColor, name, greeting, visitor }: Look & { name: string; greeting: string; visitor: string }) {
  const paint = { background: accentColor, color: readableOn(accentColor) };
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl bg-surface-3 shadow-card">
      {/* The browser */}
      <div className="flex h-11 items-center gap-3 px-4">
        <span className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2.5 rounded-full bg-line-strong" />
          ))}
        </span>
        <span className="flex h-7 flex-1 items-center rounded-full bg-bg px-3.5 text-[13px] text-fg-3">your-website.com</span>
      </div>

      {/* The website, with the chat over its corner */}
      <div className="relative bg-bg px-5 pb-5 pt-6 sm:px-7">
        <div className="absolute inset-x-5 top-6 space-y-3 sm:inset-x-7">
          <div className="h-6 w-2/5 rounded-md bg-surface-3" />
          <div className="h-3 w-4/5 rounded bg-surface-2" />
          <div className="h-3 w-3/5 rounded bg-surface-2" />
          <div className="!mt-7 grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-surface-2" />
            ))}
          </div>
          <div className="!mt-7 h-3 w-2/5 rounded bg-surface-2" />
          <div className="h-3 w-1/2 rounded bg-surface-2" />
          <div className="h-3 w-1/3 rounded bg-surface-2" />
        </div>

        <div className="relative ml-auto mt-10 max-w-[21rem] overflow-hidden rounded-[20px] bg-sheet shadow-[0_18px_50px_-12px_rgb(0_0_0/0.4),0_0_0_1px_rgb(0_0_0/0.07)] dark:shadow-[0_18px_50px_-12px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.12)]">
          <div className="flex items-center gap-3 px-4 py-3.5" style={paint}>
            <ChatbotPicture image={image} face={face} accentColor={accentColor} on="accent" className="size-10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-[650] leading-tight">{name}</span>
              <span className="mt-0.5 block text-[13px] leading-tight">Online</span>
            </span>
            <X className="size-4" strokeWidth={2} />
          </div>
          <div className="min-h-52 space-y-3 px-3.5 py-4 text-[15px] leading-normal">
            <div className="w-fit max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-surface-2 px-3.5 py-2.5 text-fg [overflow-wrap:anywhere] dark:bg-surface-3">{greeting}</div>
            <div className="ml-auto w-fit max-w-[88%] rounded-[18px] rounded-br-[6px] px-3.5 py-2.5 [overflow-wrap:anywhere]" style={paint}>
              {visitor}
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-line p-3">
            <span className="flex h-10 flex-1 items-center rounded-full border border-line-strong px-4 text-sm text-fg-4">Write a message…</span>
            <span className="flex size-10 items-center justify-center rounded-full" style={paint}>
              <ArrowUp className="size-[18px]" strokeWidth={2.25} />
            </span>
          </div>
        </div>
        <div className="relative mt-4 flex justify-end">
          <span className="flex size-14 items-center justify-center rounded-full shadow-sheet" style={paint}>
            <MessageSquare className="size-[26px]" strokeWidth={2} />
          </span>
        </div>
      </div>
    </div>
  );
}
