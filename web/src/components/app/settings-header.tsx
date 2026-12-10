import { Lock } from "lucide-react";
import { SETTINGS, type SettingsCategory } from "@/lib/permissions";

/** Title of a settings page: "Project settings" as an eyebrow, then the category and what it covers. */
export function SettingsHeader({ category, action }: { category: SettingsCategory; action?: React.ReactNode }) {
  const info = SETTINGS.find((s) => s.id === category)!;
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <p className="text-sm font-[550] text-brand-text">Project settings</p>
        <h1 className="title mt-1 text-[2rem] text-fg">{info.label}</h1>
        <p className="mt-1.5 text-[15px] text-fg-3">{info.description}</p>
      </div>
      {action}
    </div>
  );
}

/** Shown instead of a settings page the person's role can't open. */
export function NoAccess({ who = "owners and admins" }: { who?: string }) {
  return (
    <div className="flex max-w-xl items-start gap-4 rounded-3xl bg-surface-2/70 px-6 py-6">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line-strong text-fg-3">
        <Lock className="size-4" strokeWidth={1.75} />
      </span>
      <div>
        <h2 className="text-[15px] font-[600] text-fg">Only {who} can see this</h2>
        <p className="mt-1 text-sm leading-relaxed text-fg-3">Ask one of them if something here needs to change.</p>
      </div>
    </div>
  );
}

/** A labelled section of a settings page, without a box: a heading, a line of description, then the content. */
export function SettingsSection({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-fg-3">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
