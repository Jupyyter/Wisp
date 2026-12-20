import { Suspense } from "react";
import { AccountPopup } from "@/components/app/account-dialog";
import { Navigation, NavigationShell } from "@/components/app/sidebar";
import { WayProvider } from "@/components/app/way";
import { planOf } from "@/lib/billing";
import { listChatbots } from "@/lib/chatbots";
import { requireUser } from "@/lib/session";

/**
 * Everything signed-in lives under /app, in one frame that is exactly the size
 * of the window and never moves: wallpaper, the menu on it as a painted panel,
 * and next to that the page, which is made of cards. /app itself is all
 * chatbots; /app/<chatbot>/… are one chatbot's pages.
 *
 * On very wide windows the menu and the page stay together in the middle
 * (--edge is what is left on each side), so nothing is stretched.
 *
 * There is one placeholder, here, and it only shows while the dashboard is
 * first opened. Pages have none of their own (no loading.tsx): React keeps a
 * placeholder up for at least 300 ms once it shows, which made every click
 * feel slow. Without one, the old page simply stays until the new one is
 * ready; what was clicked lights up meanwhile (components/app/way.tsx).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WayProvider>
      <div className="wallpaper flex h-dvh flex-col overflow-hidden bg-room px-[var(--edge)] [--edge:0.625rem] sm:[--edge:1rem] lg:flex-row lg:gap-5 lg:py-5 lg:[--edge:max(1.25rem,calc((100vw-108rem)/2))]">
        <Suspense fallback={<NavigationShell />}>
          <Menu />
        </Suspense>
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <Suspense fallback={<div className="flex-1" aria-busy="true" />}>{children}</Suspense>
        </main>
        <AccountPopup />
      </div>
    </WayProvider>
  );
}

/** Which chatbot is open comes from the address, so going from one to another doesn't wait for this. */
async function Menu() {
  const user = await requireUser();
  const [chatbots, plan] = await Promise.all([listChatbots(user.id), planOf(user.id)]);
  return (
    <Navigation
      chatbots={chatbots.map(({ slug, name, role, waiting, image, face, accentColor }) => ({ slug, name, role, waiting, image, face, accentColor }))}
      user={{ name: user.name, email: user.email, image: user.image ?? null, plan }}
    />
  );
}
