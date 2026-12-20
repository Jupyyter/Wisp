import { cn } from "@/lib/utils";

/** Under a chatbot's drawn face: draws it with another one. */
export function AnotherFace({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "-mx-2 mt-2 block h-9 whitespace-nowrap rounded-xl text-center text-sm font-[600] text-brand-text transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:pointer-events-none disabled:opacity-45",
        className,
      )}
      {...props}
    >
      Another face
    </button>
  );
}
