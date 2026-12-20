import { faceParts } from "@/lib/faces";
import { cn, readableOn } from "@/lib/utils";

/** What a chatbot looks like. */
export type Look = { image: string | null; face: number; accentColor: string };

/**
 * A chatbot's picture: the one uploaded under Assistant or, without one, its
 * face on its own colour. It is the same everywhere the chatbot appears, the
 * chat on the customer's website included (src/widget draws it there), and
 * always a rounded square: round pictures are people. Sized by the caller.
 *
 * In the dashboard the colour takes the theme's shade, like everything painted.
 * `on` is for the other two cases: "website" is the exact colour, where one is
 * chosen, and "accent" is for where the face lies on it, as in the chat's header.
 */
export function ChatbotPicture({ image, face, accentColor, on = "theme", className }: Look & { on?: "theme" | "website" | "accent"; className?: string }) {
  const base = "size-9 shrink-0 select-none rounded-[28%]";
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- pictures are small squares served by this app
      <img src={image} alt="" aria-hidden draggable={false} className={cn(base, "object-cover", className)} />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(base, "block overflow-hidden", on === "theme" && "own-paint", className)}
      style={
        on === "theme"
          ? ({ "--own": accentColor } as React.CSSProperties)
          : { background: on === "website" ? accentColor : "color-mix(in srgb, currentColor 18%, transparent)", color: readableOn(accentColor) }
      }
    >
      <ChatbotFace face={face} className="size-full" />
    </span>
  );
}

/** Only the lines of a chatbot's face, in the current text colour: for where the colour behind it is already the chatbot's. */
export function ChatbotFace({ face, className }: { face: number; className?: string }) {
  const { wisp, eyes, mouth } = faceParts(face);
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <Part {...wisp} />
      <g className="face-eyes">
        <Part {...eyes} />
      </g>
      <Part {...mouth} />
    </svg>
  );
}

function Part({ line, fill, width }: { line?: string; fill?: string; width: number }) {
  return (
    <>
      {line && <path d={line} strokeWidth={width} />}
      {fill && <path d={fill} fill="currentColor" stroke="none" />}
    </>
  );
}

/** Two of those faces, one behind the other: the sign for all chatbots. */
export function ChatbotsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8.5 3.5h8A4.5 4.5 0 0 1 21 8v8" />
      <rect x="3" y="7.5" width="13.5" height="13.5" rx="4.2" />
      <path d="M7.7 12.8v.7M11.8 12.8v.7M7.8 16.9q1.95 1.3 3.9 0" />
    </svg>
  );
}
