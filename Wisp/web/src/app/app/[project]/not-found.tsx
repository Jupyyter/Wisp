import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

/**
 * Shown inside a project when a page or record does not exist (a deleted
 * conversation, a mistyped address), and for projects you are not a member of.
 */
export default function NotFound() {
  return (
    <div className="flex flex-col items-start py-16">
      <p className="text-sm font-[550] text-brand-text">Not found</p>
      <h1 className="title mt-2 text-[2rem] text-fg">This thread ends here</h1>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-fg-3">
        The page you asked for doesn&apos;t exist. It may have been deleted, or it belongs to a project you are not a member of.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/app" className={buttonClass()}>
          Open my projects
        </Link>
        <Link href="/app/projects" className={buttonClass({ variant: "outline" })}>
          See all projects
        </Link>
      </div>
    </div>
  );
}
