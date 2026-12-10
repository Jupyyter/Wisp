import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { AccountSettings } from "@/components/app/account-settings";
import type { SocialProviderId } from "@/components/social-buttons";
import { PageHeader } from "@/components/ui/card";
import { db, schema } from "@/lib/db";
import { socialProviders } from "@/lib/env";
import { defaultProject } from "@/lib/projects";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Your account" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const isSocial = (id: string): id is SocialProviderId => id === "google" || id === "github";

/** The person's own settings: picture, name, password and sign-in methods. Opened from the profile menu. */
export default async function AccountPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [accounts, back] = await Promise.all([
    db
      .select({ id: schema.account.id, providerId: schema.account.providerId, password: schema.account.password })
      .from(schema.account)
      .where(eq(schema.account.userId, user.id)),
    defaultProject(user.id),
  ]);
  // Back from connecting Google/GitHub: ?connected=google, or ?connect=failed&error=…
  const flash = {
    connected: typeof sp.connected === "string" ? sp.connected : null,
    error: sp.connect === "failed" ? (typeof sp.error === "string" ? sp.error : "unknown") : null,
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={back ? `/app/${back.slug}` : "/app/projects"}
        className="-ml-2 mb-6 inline-flex h-8 max-w-full items-center gap-1.5 rounded-full px-2 text-sm text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <ArrowLeft className="size-4 shrink-0" /> <span className="truncate">{back ? `Back to ${back.name}` : "Your projects"}</span>
      </Link>
      <PageHeader title="Your account" description="Your picture, your name and how you sign in. These follow you into every project." />
      <AccountSettings
        name={user.name}
        email={user.email}
        emailVerified={user.emailVerified}
        image={user.image ?? null}
        hasPassword={accounts.some((a) => a.providerId === "credential" && Boolean(a.password))}
        connected={accounts.filter((a) => isSocial(a.providerId)).map((a) => ({ provider: a.providerId as SocialProviderId, accountId: a.id }))}
        available={socialProviders()}
        flash={flash}
      />
    </div>
  );
}
