import { desc, eq } from "drizzle-orm";
import { AddSourceDialog } from "@/components/app/add-source-dialog";
import { CleanUrl } from "@/components/app/clean-url";
import { SourcesTable } from "@/components/app/sources-table";
import { PageHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { projectHome } from "@/lib/links";
import { can, ROLE_INFO } from "@/lib/permissions";
import { requireProject } from "@/lib/projects";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The knowledge base is also where a project opens, so it greets people who just joined through an invite link. */
export default async function KnowledgePage({ params, searchParams }: { params: Promise<{ project: string }>; searchParams: SearchParams }) {
  const [{ project: slug }, sp] = await Promise.all([params, searchParams]);
  const { project } = await requireProject(slug);
  const joined = sp.joined === "1";
  const canManage = can(project.role, "sources.manage");
  const sources = await db.query.sources.findMany({
    where: eq(schema.sources.workspaceId, project.id),
    orderBy: [desc(schema.sources.createdAt)],
  });
  const space = env.embeddingSpace;

  return (
    <>
      {joined && <CleanUrl path={projectHome(project.slug)} />}
      {joined && (
        <Notice tone="ok" className="mb-6">
          <strong>Welcome to {project.name}.</strong> You joined as {ROLE_INFO[project.role].label.toLowerCase()}. The arrow at the top of the menu leads to all of your projects.
        </Notice>
      )}
      <PageHeader
        title="Knowledge base"
        description={
          canManage
            ? "Everything the assistant is allowed to answer from. Indexing runs in the background worker."
            : "Everything the assistant is allowed to answer from. Owners and admins add and remove sources."
        }
        action={canManage ? <AddSourceDialog projectId={project.id} /> : undefined}
      />
      <SourcesTable
        projectId={project.id}
        base={`/app/${project.slug}`}
        canManage={canManage}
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
