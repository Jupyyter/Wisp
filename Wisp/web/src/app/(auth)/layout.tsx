import { SiteHeader } from "@/components/site-header";

/** Sign-in, sign-up and password pages: one light panel on the night frame. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-frame">
      <SiteHeader variant="minimal" />
      <div className="flex flex-1 items-center justify-center px-4 pb-16 pt-6 sm:pt-10">
        <div className="w-full max-w-[27rem] rounded-4xl bg-surface p-7 text-fg sm:p-10">{children}</div>
      </div>
    </div>
  );
}
