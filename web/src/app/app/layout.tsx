import { AccountPopup } from "@/components/app/account-dialog";

/**
 * Everything signed-in lives under /app: a project's dashboard at
 * /app/<project>/…, and the pages that belong to the person rather than to a
 * project (all projects, a new project) beside it. The account popup
 * (Account, Billing, Usage) is mounted once here and opened from anywhere.
 */
export default function AppRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-frame">
      {children}
      <AccountPopup />
    </div>
  );
}
