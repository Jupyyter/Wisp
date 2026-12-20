import { LockKeyhole } from "lucide-react";
import { PageIcon } from "@/components/app/page-icon";
import { Card, PageHeader } from "@/components/ui/card";
import { PAGES, type ChatbotPage } from "@/lib/permissions";

/** Title of one of the settings pages, with at most one action beside it. */
export function SettingsHeader({ page, action }: { page: ChatbotPage; action?: React.ReactNode }) {
  return <PageHeader title={PAGES.find((p) => p.id === page)!.label} icon={<PageIcon page={page} />} action={action} />;
}

/** Shown instead of a page the person's role can't open. */
export function NoAccess() {
  return (
    <Card className="max-w-xl" title="Only the owner and admins can see this" icon={<LockKeyhole />}>
      <p className="text-[15px] leading-relaxed text-fg-2">Ask one of them if something here needs to change.</p>
    </Card>
  );
}
