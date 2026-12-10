import { and, count, eq } from "drizzle-orm";
import { Playground } from "@/components/chat/playground";
import { PageHeader } from "@/components/ui/card";
import { db, schema } from "@/lib/db";
import { requireProject } from "@/lib/projects";

export default async function PlaygroundPage({ params }: { params: Promise<{ project: string }> }) {
  const { project: workspace, bot } = await requireProject((await params).project);
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.sources)
    .where(and(eq(schema.sources.workspaceId, workspace.id), eq(schema.sources.status, "ready")));

  return (
    <>
      <PageHeader title="Playground" description="Chat with your assistant and inspect exactly what it retrieved." />
      <Playground projectId={workspace.id} base={`/app/${workspace.slug}`} botName={bot.name} greeting={bot.greeting || "Hi! Ask me anything about our product."} hasSources={Number(n) > 0} />
    </>
  );
}
