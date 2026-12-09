import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-frame">
      <SiteHeader />
      <main className="on-frame flex flex-1 items-center text-frame-fg">
        <div className="mx-auto w-full max-w-6xl px-5 py-20">
          <p className="text-[15px] font-[550] text-frame-accent">404</p>
          <h1 className="display mt-3 text-[clamp(2.5rem,5.6vw,4.5rem)]">This thread ends here.</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-frame-fg-2">The page you asked for does not exist, or it has moved.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className={buttonClass({ variant: "inverse", size: "lg" })}>
              Go to the home page
            </Link>
            <Link href="/docs" className={buttonClass({ variant: "frame-outline", size: "lg" })}>
              Read the API docs
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
