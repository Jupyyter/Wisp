import { SiteHeader } from "@/components/site-header";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-grid flex min-h-full flex-1 flex-col">
      <SiteHeader variant="minimal" />
      <div className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 shadow-soft">{children}</div>
      </div>
    </div>
  );
}
