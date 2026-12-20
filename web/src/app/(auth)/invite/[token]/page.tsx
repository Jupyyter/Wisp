import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Link2Off } from "lucide-react";
import { ChatbotPicture } from "@/components/chatbot-picture";
import { AcceptButton, SwitchAccount } from "@/components/invite-actions";
import { buttonClass } from "@/components/ui/button";
import { chatbotById } from "@/lib/chatbots";
import { chatbotHome } from "@/lib/links";
import { findInvite } from "@/lib/managers";
import { ROLE_INFO } from "@/lib/permissions";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Your invite" };

/**
 * Where an invite link leads. Shows which chatbot it is for and what the role
 * allows, then: accept (signed in), or create an account / sign in and come
 * straight back here.
 */
export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-surface-2" aria-busy="true" aria-label="Loading" />}>
      <Invite params={params} />
    </Suspense>
  );
}

/** The page takes the colour of the chatbot the invite is for, like the chatbot's own pages (see components/app/sidebar.tsx). */
function Paint({ colour }: { colour: string }) {
  return /^#[0-9a-f]{6}$/i.test(colour) ? <style>{`:root{--paint:${colour}}`}</style> : null;
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [found, session] = await Promise.all([findInvite(token), getSession()]);

  if (found && session && (await chatbotById(session.user.id, found.chatbot.id))) {
    return (
      <>
        <Paint colour={found.chatbot.accentColor} />
        <ChatbotPicture {...found.chatbot} className="size-28 shadow-soft" />
        <h1 className="title mt-6 text-[2rem] text-fg">You already manage {found.chatbot.name}</h1>
        <p className="mb-7 mt-2.5 text-base leading-relaxed text-fg-2">This link is for people who don&apos;t yet. Nothing changes for you.</p>
        <Link href={chatbotHome(found.chatbot.slug)} className={buttonClass({ size: "lg", className: "w-full" })}>
          Open {found.chatbot.name}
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
          : `Somebody who manages ${found.chatbot.name} turned it off.`;
    return (
      <>
        <span className="flex size-16 items-center justify-center rounded-2xl bg-surface-3 text-fg-2">
          <Link2Off className="size-7" strokeWidth={2} />
        </span>
        <h1 className="title mt-5 text-[2rem] text-fg">This invite link doesn&apos;t work</h1>
        <p className="mb-7 mt-2.5 text-base leading-relaxed text-fg-2">
          {why} Ask {found?.creatorName ?? "the person who sent it"} for a new one.
        </p>
        <Link href={session ? "/app" : "/"} className={buttonClass({ size: "lg", variant: "outline", className: "w-full" })}>
          {session ? "Go to my chatbots" : "Go to the home page"}
        </Link>
      </>
    );
  }

  const role = ROLE_INFO[found.role];
  const next = encodeURIComponent(`/invite/${token}`);

  return (
    <>
      <Paint colour={found.chatbot.accentColor} />
      <ChatbotPicture {...found.chatbot} className="blink size-28 shadow-soft" />
      <p className="mt-6 text-base font-[600] text-fg-2">{found.creatorName ? `${found.creatorName} invited you to` : "You're invited to"}</p>
      <h1 className="title mt-1 text-[2rem] text-fg">Help manage {found.chatbot.name}</h1>
      <p className="mt-2.5 text-base leading-relaxed text-fg-3">
        It answers customers on a website, with Wisp. You&apos;d be an <strong className="font-[600] text-fg">{role.label.toLowerCase()}</strong>:{" "}
        {role.description.charAt(0).toLowerCase() + role.description.slice(1)}
      </p>

      <div className="mt-7">
        {session ? (
          <>
            <AcceptButton token={token} />
            <p className="mt-4 text-center text-[15px] text-fg-3">
              Signed in as {session.user.email}. <SwitchAccount token={token} />
            </p>
          </>
        ) : (
          <div className="space-y-3">
            <Link href={`/signup?next=${next}`} className={buttonClass({ size: "lg", className: "w-full" })}>
              Create an account to accept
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
