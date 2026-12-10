import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { Link2Off } from "lucide-react";
import { JoinButton, SwitchAccount } from "@/components/invite-actions";
import { ProjectTile } from "@/components/app/project-tile";
import { buttonClass } from "@/components/ui/button";
import { db, schema } from "@/lib/db";
import { projectHome } from "@/lib/links";
import { findInvite } from "@/lib/members";
import { ROLE_INFO } from "@/lib/permissions";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Join a project" };

/**
 * Where an invite link leads. Shows which project it is and what the role
 * allows, then: join (signed in), or create an account / sign in and come
 * straight back here.
 */
export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" aria-label="Loading" />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [found, session] = await Promise.all([findInvite(token), getSession()]);

  const member =
    found && session
      ? await db.query.memberships.findFirst({
          where: and(eq(schema.memberships.workspaceId, found.project.id), eq(schema.memberships.userId, session.user.id)),
          columns: { id: true },
        })
      : null;

  if (found && member) {
    return (
      <>
        <ProjectTile name={found.project.name} image={found.project.image} color={found.accentColor ?? "#6d5dfc"} className="size-12 rounded-2xl text-xl" />
        <h1 className="title mt-5 text-[1.75rem] text-fg">You&apos;re already in {found.project.name}</h1>
        <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">This link is for people who aren&apos;t members yet. Nothing changes for you.</p>
        <Link href={projectHome(found.project.slug)} className={buttonClass({ size: "lg", className: "w-full" })}>
          Open {found.project.name}
        </Link>
      </>
    );
  }

  if (!found || found.state !== "active") {
    const why = !found
      ? "The link is incomplete or was never valid. Check that it was copied whole."
      : found.state === "expired"
        ? "Invite links work for a limited time, and this one has run out."
        : found.state === "used-up"
          ? "It was made for a set number of people, and they have all joined."
          : "Someone in the project turned it off.";
    return (
      <>
        <span className="flex size-12 items-center justify-center rounded-full border-[1.5px] border-line-strong text-fg-3">
          <Link2Off className="size-5" strokeWidth={1.75} />
        </span>
        <h1 className="title mt-5 text-[1.75rem] text-fg">This invite link doesn&apos;t work</h1>
        <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">
          {why} Ask {found?.creatorName ?? "the person who sent it"} for a new one.
        </p>
        <Link href={session ? "/app" : "/"} className={buttonClass({ size: "lg", variant: "outline", className: "w-full" })}>
          {session ? "Go to my projects" : "Go to the home page"}
        </Link>
      </>
    );
  }

  const role = ROLE_INFO[found.role];
  const next = encodeURIComponent(`/invite/${token}`);

  return (
    <>
      <ProjectTile name={found.project.name} image={found.project.image} color={found.accentColor ?? "#6d5dfc"} className="size-12 rounded-2xl text-xl" />
      <p className="mt-5 text-sm font-[550] text-brand-text">{found.creatorName ? `${found.creatorName} invited you` : "You're invited"}</p>
      <h1 className="title mt-1 text-[1.75rem] text-fg">Join {found.project.name}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-fg-3">
        A support assistant on Wisp. You&apos;ll join as <strong className="font-[600] text-fg">{role.label.toLowerCase()}</strong>: {role.description.charAt(0).toLowerCase() + role.description.slice(1)}
      </p>

      <div className="mt-7">
        {session ? (
          <>
            <JoinButton token={token} projectName={found.project.name} />
            <p className="mt-4 text-center text-sm text-fg-3">
              Joining as {session.user.email}. <SwitchAccount token={token} />
            </p>
          </>
        ) : (
          <div className="space-y-3">
            <Link href={`/signup?next=${next}`} className={buttonClass({ size: "lg", className: "w-full" })}>
              Create an account to join
            </Link>
            <Link href={`/login?next=${next}`} className={buttonClass({ size: "lg", variant: "outline", className: "w-full" })}>
              I already have an account
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
