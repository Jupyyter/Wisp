import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/** Shown inside the dashboard when a page or record does not exist (for example a deleted conversation). */
export default function NotFound() {
  return (
    <div className="flex flex-col items-start py-16">
      <p className="text-sm font-[550] text-brand-text">Not found</p>
      <h1 className="title mt-2 text-[2rem] text-fg">This thread ends here</h1>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-fg-3">
        The page you asked for does not exist in this workspace. It may have been deleted, or the link may belong to another workspace.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/app" className={buttonClass()}>
          Go to the overview
        </Link>
        <Link href="/app/conversations" className={buttonClass({ variant: "outline" })}>
          Open the inbox
        </Link>
      </div>
    </div>
  );
}
