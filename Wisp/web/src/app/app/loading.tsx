import { Mark } from "@/components/logo";

/** Shown for the moment it takes /app to work out which project to open. */
export default function Loading() {
  return (
    <div className="on-frame flex flex-1 items-center justify-center" aria-busy="true" aria-label="Loading">
      <Mark className="size-9 animate-pulse text-frame-accent" />
    </div>
  );
}
