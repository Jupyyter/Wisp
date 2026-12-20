import { cn } from "@/lib/utils";

/*
 * How a page lies on the wallpaper, beside the menu. Two kinds:
 *
 *   <Scroll>               a page that is read or filled in: cards that are as
 *                          tall as what is in them, and scroll together
 *   <Panes> <Pane> <Pane>  a tool: cards side by side as tall as the window,
 *                          each scrolling on its own, with fixed bars at their
 *                          top and foot
 *
 * No hooks here, so server components and client components can both use them.
 */

export function Scroll({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    // Reaches past the page to the right edge of the window, so that is where its scrollbar is; and over the
    // space above and below the menu, so content doesn't stop short of the window's edge.
    <div className="-mx-[var(--edge)] min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--edge)] pb-6 lg:-my-5 lg:ml-0 lg:pb-10 lg:pl-0 lg:pt-5">
      <div className={cn("animate-page", className)}>{children}</div>
    </div>
  );
}

/** Where there is no room for both cards (below `lg`), one shows at a time; each says which with its own classes. */
export function Panes({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex min-h-0 flex-1 gap-4", className)}>{children}</div>;
}

export function Pane({ children, className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl bg-bg shadow-card lg:rounded-4xl", className)} {...props}>
      {children}
    </section>
  );
}

/** The fixed bar at the top of a pane. The bars of panes side by side share one height, so their rules line up. */
export function PaneBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex min-h-[4.5rem] shrink-0 items-center gap-3 border-b border-line px-4 py-3 md:px-5", className)}>{children}</div>;
}
