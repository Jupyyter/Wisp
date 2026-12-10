import type { Metadata } from "next";
import Link from "next/link";
import { AppWindow, ArrowLeft, BookOpenText, Gauge, Inbox, Users } from "lucide-react";
import { OpenAccount } from "@/components/app/account-store";
import { NewProjectForm } from "@/components/app/new-project-form";
import { Notice } from "@/components/ui/input";
import { checkProjectQuota } from "@/lib/billing";
import { listProjects } from "@/lib/projects";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "New project" };


const PARTS = [
  { icon: BookOpenText, title: "A knowledge base", text: "The PDFs, pages and notes the assistant answers from." },
  { icon: AppWindow, title: "An assistant and its widget", text: "Its own name, instructions, colour and snippet." },
  { icon: Inbox, title: "An inbox", text: "Every conversation, and the ones waiting for a person." },
  { icon: Users, title: "A team", text: "Invite people by link, as admins or agents." },
  { icon: Gauge, title: "Your plan behind it", text: "It draws on your account's messages and sources, like your other projects." },
];

export default async function NewProjectPage() {
  const user = await requireUser();
  const [projects, limit] = await Promise.all([listProjects(user.id), checkProjectQuota(user.id)]);
  const first = projects.length === 0;
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        {!first && (
          <Link href="/app/projects" className="-ml-2 mb-6 inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg">
            <ArrowLeft className="size-4" /> All projects
          </Link>
        )}
        <p className="text-sm font-[550] text-brand-text">{first ? `Welcome, ${firstName}` : "New project"}</p>
        <h1 className="title mt-1 text-[2.25rem] text-fg">{first ? "Name your first project" : "Start another project"}</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-fg-3">
          A project is one support assistant with everything it needs. Make one per product, website or client, and switch between them from the top of the menu.
        </p>

        <div className="mt-8 max-w-md space-y-5">
          {limit && (
            <Notice tone="warn" className="text-[13px]">
              {limit}{" "}
              <OpenAccount tab="usage" className="font-[600] underline underline-offset-4">
                See your usage
              </OpenAccount>
            </Notice>
          )}
          <NewProjectForm disabled={Boolean(limit)} suggestion={first ? `${firstName}'s support` : undefined} />
        </div>
      </div>

      <aside className="min-w-0 lg:col-span-5" aria-label="What a project holds">
        <div className="rounded-3xl bg-surface-2/70 p-6 sm:p-7">
          <h2 className="text-sm font-[600] text-fg">Every project gets</h2>
          <ol className="thread mt-5">
            {PARTS.map((p) => (
              <li key={p.title} className="held-bot">
                <span className="knot flex size-[1.375rem] items-center justify-center rounded-full border-[1.5px] border-brand bg-surface-2 text-brand-text">
                  <p.icon className="size-3" strokeWidth={2.25} />
                </span>
                <div className="text-[15px] font-[550] leading-snug text-fg">{p.title}</div>
                <div className="mt-0.5 text-[13px] leading-relaxed text-fg-3">{p.text}</div>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
