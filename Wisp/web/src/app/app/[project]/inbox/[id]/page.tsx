import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { ConversationView } from "@/components/app/conversation-view";
import { db, schema } from "@/lib/db";
import { requireProject } from "@/lib/projects";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({ params }: { params: Promise<{ project: string; id: string }> }) {
  const { project: slug, id } = await params;
  const { project: workspace } = await requireProject(slug);
  if (!UUID.test(id)) notFound();

  const conversation = await db.query.conversations.findFirst({
    where: and(eq(schema.conversations.id, id), eq(schema.conversations.workspaceId, workspace.id)),
  });
  if (!conversation) notFound();

  const messages = await db.query.messages.findMany({
    where: eq(schema.messages.conversationId, id),
    orderBy: [asc(schema.messages.createdAt)],
  });

  return (
    <>
      <Link href={`/app/${workspace.slug}/inbox`} className="-ml-2 mb-4 inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm text-fg-3 transition-colors hover:bg-surface-2 hover:text-fg">
        <ArrowLeft className="size-4" /> Back to inbox
      </Link>
      <ConversationView
        conversation={{
          id: conversation.id,
          title: conversation.title,
          status: conversation.status,
          channel: conversation.channel,
          visitorId: conversation.visitorId,
          createdAt: conversation.createdAt.toISOString(),
        }}
        messages={messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          citations: m.citations ?? [],
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
