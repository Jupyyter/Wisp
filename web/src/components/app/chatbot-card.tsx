import { ActivityBars } from "@/components/app/activity-bars";
import { WayLink } from "@/components/app/way";
import { ChatbotFace, ChatbotPicture } from "@/components/chatbot-picture";
import { LocalTime } from "@/components/ui/time";
import type { ChatbotSummary } from "@/lib/chatbots";
import { chatbotHome } from "@/lib/links";
import type { Overview } from "@/lib/overview";
import { ROLE_INFO } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/**
 * One chatbot on the home page, as the door to its room: painted in its colour,
 * with the chatbot looking in from below. It says for itself how it is doing:
 * who is waiting for a person, what it was asked last, or what it still needs.
 * Clicking it opens its inbox.
 */
export function ChatbotCard({ chatbot, overview, owner, busiest, tall }: { chatbot: ChatbotSummary; overview: Overview; owner: string | null; busiest: number; tall: boolean }) {
  const { name, role, waiting, accentColor, image, face } = chatbot;
  const { days } = overview;
  const total = days.reduce((sum, d) => sum + d.n, 0);

  return (
    <li className="room @container min-w-0" style={{ "--paint": accentColor } as React.CSSProperties}>
      <WayLink
        href={chatbotHome(chatbot.slug)}
        className={cn(
          "painted wallpaper group flex h-full flex-col overflow-hidden rounded-4xl p-5 shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-pop sm:min-h-[25rem] sm:p-6",
          tall && "lg:min-h-[min(54dvh,31rem)]",
        )}
      >
        <div className="px-1 pb-4">
          <h2 className="title truncate text-2xl" title={name}>
            {name}
          </h2>
          {role !== "owner" && (
            <p className="mt-0.5 truncate text-[15px]">
              {owner ?? "Somebody else"} owns it, you&apos;re an {ROLE_INFO[role].label.toLowerCase()}
            </p>
          )}
        </div>

        <div className="relative mt-auto rounded-3xl bg-bg px-5 py-4 text-fg shadow-soft">
          <News waiting={waiting} overview={overview} />
          {/* The bubble's tail, towards whoever says it. */}
          <span aria-hidden className="absolute left-14 top-full h-4 w-5 bg-bg [clip-path:polygon(0_0,100%_0,18%_100%)] sm:left-16" />
        </div>

        <div className="flex items-end gap-5 pt-8 @[26rem]:gap-7">
          {image ? (
            <ChatbotPicture {...chatbot} className="-mb-12 size-36 rounded-[2.25rem] shadow-soft ring-4 ring-white/90 transition-transform duration-200 group-hover:-translate-y-2 @[26rem]:size-40" />
          ) : (
            <span className="-mb-12 block shrink-0 transition-transform duration-200 group-hover:-translate-y-2">
              <ChatbotFace face={face} className={cn("size-40 overflow-visible", tall ? "@[26rem]:size-52" : "@[26rem]:size-44")} />
            </span>
          )}
          {total > 0 && (
            <div className="min-w-0 flex-1 pb-1">
              <ActivityBars days={days} max={busiest} />
              <p className="mt-2 text-[15px] leading-snug">
                <span className="font-[650] tabular-nums">{total.toLocaleString("en-US")}</span> {total === 1 ? "chat" : "chats"} <span className="whitespace-nowrap">in {days.length} days</span>
              </p>
            </div>
          )}
        </div>
      </WayLink>
    </li>
  );
}

/** The one thing worth knowing about a chatbot right now, in its own words. */
function News({ waiting, overview: { sources, questions } }: { waiting: number; overview: Overview }) {
  const { ready, reading, failed } = sources;
  const say = (text: React.ReactNode) => <p className="text-[17px] font-[620] leading-snug">{text}</p>;
  const quotes = (
    <ul className="mt-2 space-y-1.5 text-[15px] text-fg-2">
      {questions.map((q) => (
        <li key={q.at + q.text} className="flex items-baseline gap-3">
          <span className={cn("min-w-0 flex-1", questions.length === 1 ? "line-clamp-2 [overflow-wrap:anywhere]" : "truncate")}>“{q.text}”</span>
          <LocalTime value={q.at} mode="short" className="shrink-0 text-sm tabular-nums text-fg-3" />
        </li>
      ))}
    </ul>
  );

  if (waiting > 0) {
    return (
      <>
        <p className="flex items-center gap-2.5 text-[17px] font-[620] leading-snug">
          <span className="min-w-7 rounded-full bg-human px-2 text-center text-[15px] font-[700] leading-7 text-human-fg tabular-nums">{waiting}</span>
          {waiting === 1 ? "person is waiting for you" : "people are waiting for you"}
        </p>
        {quotes}
      </>
    );
  }
  if (reading > 0) return say(`I'm reading ${reading === 1 ? "a source" : `${reading} sources`}`);
  if (ready === 0) return say(failed > 0 ? "I couldn't read what you gave me" : "I have nothing to answer from yet");
  if (questions.length === 0) return say("I'm ready, but nobody has asked me anything yet");
  return (
    <>
      {say("Asked lately")}
      {quotes}
    </>
  );
}
