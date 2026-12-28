import Link from "next/link";
import { ChatbotFace } from "@/components/chatbot-picture";
import { LARCH } from "@/components/landing-cast";
import { SiteShell } from "@/components/site-shell";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell page="none">
      <main className="painted wallpaper relative flex min-h-[34rem] flex-1 flex-col overflow-hidden rounded-4xl px-7 pt-12 shadow-card sm:px-12 sm:pt-16">
        <h1 className="display max-w-2xl text-[clamp(2.75rem,6vw,5rem)]">I don&apos;t have an answer for this one.</h1>
        <p className="mt-5 max-w-md text-lg leading-relaxed">The page you asked for doesn&apos;t exist, or it has moved.</p>
        <Link href="/" className={buttonClass({ variant: "light", size: "lg", className: "mt-8 self-start" })}>
          Go to the home page
        </Link>
        <ChatbotFace face={LARCH.face} className="-mb-14 ml-auto mt-auto size-72 overflow-visible sm:size-96" />
      </main>
    </SiteShell>
  );
}
