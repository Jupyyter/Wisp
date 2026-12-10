import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/app/sources-table";
import { buttonClass } from "@/components/ui/button";
import { Knot } from "@/components/ui/knot";
import { Notice } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/time";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { requireProject } from "@/lib/projects";

const CHUNKS_SHOWN = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const kind: Record<string, string> = { pdf: "PDF document", url: "Web page", text: "Text" };

/** One source of the knowledge base: where it came from and the exact passages the assistant can quote. */
export default async function SourcePage({ params }: { params: Promise<{ project: string; id: string }> }) {
  const { project: slug, id } = await params;
  const { project } = await requireProject(slug);
  if (!UUID.test(id)) notFound();

  const source = await db.query.sources.findFirst({
    where: and(eq(schema.sources.id, id), eq(schema.sources.workspaceId, project.id)),
  });
  if (!source) notFound();

  const chunks = await db
    .select({ id: schema.chunks.id, idx: schema.chunks.idx, content: schema.chunks.content, meta: schema.chunks.meta })
    .from(schema.chunks)
    .where(eq(schema.chunks.sourceId, source.id))
    .orderBy(asc(schema.chunks.idx))
    .limit(CHUNKS_SHOWN);

  const stale = source.status === "ready" && source.embeddingSpace !== null && source.embeddingSpace !== env.embeddingSpace;
  const hasFile = source.type === "pdf" ? Boolean(source.filePath) : source.type === "text";
  const indexing = source.status === "queued" || source.status === "processing";

  return (
    <>
      <Link href={`/app/${project.slug}/knowledge`} className="mb-5 inline-flex items-center gap-1.5 rounded-full text-sm text-fg-3 transition-colors hover:text-fg">
        <ArrowLeft className="size-4" /> Knowledge base
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="title break-words text-[2rem] text-fg">{source.name}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-fg-3">
            <StatusBadge status={source.status} stale={stale} />
            <span>{kind[source.type] ?? source.type}</span>
            <span className="tabular-nums">
              {source.chunkCount === 1 ? "1 chunk" : `${source.chunkCount} chunks`}, {source.charCount.toLocaleString("en-US")} characters
            </span>
            <span>
              Added <LocalTime value={source.createdAt.toISOString()} mode="ago" />
            </span>
          </div>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex max-w-full items-center gap-1.5 text-sm font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text"
            >
              <span className="truncate">{source.url}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          )}
        </div>
        {hasFile && (
          <a href={`/api/sources/${source.id}/file`} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "outline" })}>
            <Download className="size-4" /> {source.type === "pdf" ? "Open PDF" : "Open text"}
          </a>
        )}
      </div>

      {source.status === "failed" && source.error && (
        <Notice tone="danger" className="mb-6">
          <strong>Indexing failed.</strong> {source.error}
        </Notice>
      )}
      {stale && (
        <Notice tone="warn" className="mb-6">
          This source was indexed with a different embedding model, so search ignores it. Re-index it from the knowledge base.
        </Notice>
      )}

      <section aria-labelledby="passages-heading" className="max-w-3xl">
        <h2 id="passages-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
          Indexed passages
        </h2>
        <p className="mt-0.5 text-sm text-fg-3">What the worker extracted. The assistant searches these and quotes them in its answers.</p>

        {chunks.length === 0 ? (
          <p className="mt-6 text-sm text-fg-3">{indexing ? "This source is still being indexed. Reload in a few seconds." : "Nothing has been indexed for this source."}</p>
        ) : (
          // The passages in order, on one thread: each knot is a passage the assistant can cite.
          <ol className="thread mt-6">
            {chunks.map((c) => (
              <li key={c.id}>
                <Knot tone="brand" className="knot bg-bg">
                  {c.idx + 1}
                </Knot>
                <div className="mb-1.5 flex items-center gap-3 text-[13px] text-fg-3">
                  {c.meta?.page ? <span>Page {c.meta.page}</span> : null}
                  <span className="tabular-nums">{c.content.length.toLocaleString("en-US")} characters</span>
                </div>
                <blockquote className="passage whitespace-pre-wrap break-words rounded-2xl bg-surface-2 px-4 py-3 text-[15px] leading-relaxed text-fg-2">{c.content}</blockquote>
              </li>
            ))}
          </ol>
        )}
        {source.chunkCount > chunks.length && chunks.length > 0 && (
          <p className="mt-5 text-[13px] text-fg-3">
            Showing the first {chunks.length} of {source.chunkCount} passages.
          </p>
        )}
      </section>
    </>
  );
}
