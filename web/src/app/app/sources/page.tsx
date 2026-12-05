import { desc, eq } from "drizzle-orm";
import { AddSourceDialog } from "@/components/app/add-source-dialog";
import { SourcesTable } from "@/components/app/sources-table";
import { PageHeader } from "@/components/ui/card";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { requireContext } from "@/lib/session";

export default async function SourcesPage() {
  const { workspace } = await requireContext();
  const sources = await db.query.sources.findMany({
    where: eq(schema.sources.workspaceId, workspace.id),
    orderBy: [desc(schema.sources.createdAt)],
  });
  const space = env.embeddingSpace;

  return (
    <>
      <PageHeader
        title="Knowledge base"
        description="Everything the assistant is allowed to answer from. Indexing runs in the background worker."
        action={<AddSourceDialog />}
      />
      <SourcesTable
        sources={sources.map((s) => ({
          id: s.id,
          type: s.type,
          name: s.name,
          url: s.url,
          status: s.status,
          error: s.error,
          chunkCount: s.chunkCount,
          charCount: s.charCount,
          createdAt: s.createdAt.toISOString(),
          // Indexed with a different embedding model than the one configured now.
          stale: s.status === "ready" && s.embeddingSpace !== null && s.embeddingSpace !== space,
        }))}
      />
    </>
  );
}
