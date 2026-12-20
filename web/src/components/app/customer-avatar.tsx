import { Check, CodeXml, Headset, MessagesSquare, UserRound } from "lucide-react";
import { colourOf } from "@/lib/hue";
import { cn } from "@/lib/utils";

const CHANNEL_ICON = { widget: UserRound, api: CodeXml, playground: MessagesSquare } as const;

/**
 * Who wrote to the chatbot. Visitors have no name or picture, so each gets a
 * colour of their own; the sign says how they came (the website's chat, the
 * API, or somebody trying the playground). With `status`, a small mark on the
 * corner: a person is needed, or it is closed.
 */
export function CustomerAvatar({ seed, channel, status, className }: { seed: string; channel: string; status?: string; className?: string }) {
  const Icon = CHANNEL_ICON[channel as keyof typeof CHANNEL_ICON] ?? UserRound;
  return (
    <span aria-hidden className={cn("relative flex size-11 shrink-0 items-center justify-center rounded-full text-white", className)} style={{ background: colourOf(seed) }}>
      <Icon className="size-[48%]" strokeWidth={2.1} />
      {status === "handoff" && (
        <span className="absolute -bottom-1 -right-1 flex size-[1.375rem] items-center justify-center rounded-full bg-human text-human-fg ring-2 ring-bg">
          <Headset className="size-3" strokeWidth={2.5} />
        </span>
      )}
      {status === "closed" && (
        <span className="absolute -bottom-1 -right-1 flex size-[1.375rem] items-center justify-center rounded-full bg-surface-3 text-fg-2 ring-2 ring-bg">
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
    </span>
  );
}
