import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { ChatbotCard } from "@/components/app/chatbot-card";
import { KeepFresh } from "@/components/app/keep-fresh";
import { FirstChatbot, NewChatbot } from "@/components/app/new-chatbot";
import { Scroll } from "@/components/app/panes";
import { PageHeader } from "@/components/ui/card";
import { checkChatbotQuota, planOf } from "@/lib/billing";
import { lastChatbot, listChatbots, nextLook } from "@/lib/chatbots";
import { db, schema } from "@/lib/db";
import { overviewOf } from "@/lib/overview";
import { PAGES } from "@/lib/permissions";
import { PLAN_CATALOG } from "@/lib/plans";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Chatbots" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The home page: every chatbot the person can open, and making a new one.
 * Somebody without one starts by making their first.
 *
 * `?to=` is for links that mean "this page of your chatbot" but can't know
 * which chatbot, such as /app?to=api in the API docs: the one opened last.
 */
export default async function ChatbotsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const { to } = await searchParams;
  const page = typeof to === "string" ? /^([a-z]+)(\/[a-z0-9-]+)?$/.exec(to)?.[1] : undefined;
  if (PAGES.some((p) => p.id === page)) {
    const chatbot = await lastChatbot(user.id);
    if (chatbot) redirect(`/app/${chatbot.slug}/${to}`);
  }

  const chatbots = await listChatbots(user.id);
  const [look, limit] = await Promise.all([nextLook(user.id), checkChatbotQuota(user.id)]);

  if (chatbots.length === 0) {
    return (
      <Scroll className="mx-auto flex min-h-full max-w-[60rem] flex-col justify-center">
        <h1 className="title text-center text-[2rem] text-fg sm:text-[2.5rem]">Welcome, {user.name.trim().split(/\s+/)[0] || "there"}. Make your first chatbot.</h1>
        <p className="mx-auto mb-9 mt-3 max-w-lg text-center text-[17px] leading-relaxed text-fg-2">
          It answers your customers from the documents and pages you give it, and calls you when it can&apos;t.
        </p>
        <FirstChatbot look={look} limit={limit} />
      </Scroll>
    );
  }

  const ids = chatbots.map((c) => c.id);
  const shared = chatbots.filter((c) => c.role !== "owner").map((c) => c.id);
  const [overview, owners, planId] = await Promise.all([
    overviewOf(ids),
    shared.length > 0
      ? db
          .select({ id: schema.managers.chatbotId, name: schema.user.name })
          .from(schema.managers)
          .innerJoin(schema.user, eq(schema.user.id, schema.managers.userId))
          .where(and(inArray(schema.managers.chatbotId, shared), eq(schema.managers.role, "owner")))
      : [],
    planOf(user.id),
  ]);
  const plan = PLAN_CATALOG[planId];
  // One scale for every chart on the page, so a busy chatbot looks busier than a quiet one.
  const busiest = Math.max(4, ...[...overview.values()].flatMap((o) => o.days.map((d) => d.n)));

  // While they all fit in one row (two, or three on a wide window), the cards use the height there is.
  const oneRow = chatbots.length === 2 || chatbots.length === 3;
  return (
    <Scroll>
      <KeepFresh seconds={10} />
      <PageHeader
        title="Chatbots"
        description={
          limit && (
            <>
              The {plan.name} plan allows {plan.limits.chatbots} chatbots.{" "}
              <Link href="/app/plans" className="font-[620] text-brand-text underline decoration-brand-line decoration-2 underline-offset-4 hover:decoration-brand-text">
                See the plans
              </Link>{" "}
              to make another.
            </>
          )
        }
        action={<NewChatbot look={look} limit={limit} />}
      />
      <ul className={cn("grid gap-5", chatbots.length === 1 ? "max-w-3xl" : "md:grid-cols-2", chatbots.length > 2 && "min-[88rem]:grid-cols-3")}>
        {chatbots.map((c) => (
          <ChatbotCard key={c.id} chatbot={c} overview={overview.get(c.id)!} owner={owners.find((o) => o.id === c.id)?.name ?? null} busiest={busiest} tall={oneRow} />
        ))}
      </ul>
    </Scroll>
  );
}
