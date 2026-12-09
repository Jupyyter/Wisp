import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { StatusBadge } from "@/components/app/sources-table";
import { buttonClass } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/input";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { requireContext } from "@/lib/session";
import { timeAgo } from "@/lib/utils";

const CHUNKS_SHOWN = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const kind: Record<string, string> = { pdf: "PDF document", url: "Web page", text: "Text" };

/** One source of the knowledge base: where it came from and the exact passages the assistant can quote. */
export default async function SourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireContext();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const source = await db.query.sources.findFirst({
    where: and(eq(schema.sources.id, id), eq(schema.sources.workspaceId, workspace.id)),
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

  return (
    <>
      <Link href="/app/sources" className="mb-4 inline-flex items-center gap-1.5 text-sm text-fg-3 transition-colors hover:text-fg">
        <ArrowLeft className="size-4" /> Knowledge base
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight text-fg">{source.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-3">
            <StatusBadge status={source.status} stale={stale} />
            <span>{kind[source.type] ?? source.type}</span>
            <span>
              {source.chunkCount} chunks · {source.charCount.toLocaleString("en-US")} characters
            </span>
            <span>added {timeAgo(source.createdAt)}</span>
          </div>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-brand-text underline-offset-2 hover:underline"
            >
              <span className="truncate">{source.url}</span>
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {source.url && (
            <a href={source.url} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "outline" })}>
              Open page <ExternalLink className="size-3.5" />
            </a>
          )}
          {hasFile && (
            <a href={`/api/sources/${source.id}/file`} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "outline" })}>
              <Download className="size-4" /> {source.type === "pdf" ? "Open PDF" : "Open text"}
            </a>
          )}
        </div>
      </div>

      {source.status === "failed" && source.error && (
        <Notice tone="danger" className="mb-5">
          <strong>Indexing failed.</strong> {source.error}
        </Notice>
      )}
      {stale && (
        <Notice tone="warn" className="mb-5">
          This source was indexed with a different embedding model, so search ignores it. Re-index it from the knowledge base.
        </Notice>
      )}

      <Card>
        <CardHeader
          title="Indexed content"
          description="The passages the worker extracted. These are what the assistant searches and quotes from."
        />
        <CardBody>
          {chunks.length === 0 ? (
            <p className="text-sm text-fg-3">
              {source.status === "queued" || source.status === "processing"
                ? "This source is still being indexed — reload in a few seconds."
                : "Nothing has been indexed for this source."}
            </p>
          ) : (
            <ol className="space-y-3">
              {chunks.map((c) => (
                <li key={c.id} className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium text-fg-4">
                    <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-brand-text">#{c.idx + 1}</span>
                    {c.meta?.page ? <span>page {c.meta.page}</span> : null}
                    <span>{c.content.length.toLocaleString("en-US")} characters</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-fg-2">{c.content}</p>
                </li>
              ))}
            </ol>
          )}
          {source.chunkCount > chunks.length && chunks.length > 0 && (
            <p className="mt-4 text-xs text-fg-3">
              Showing the first {chunks.length} of {source.chunkCount} chunks.
            </p>
          )}
        </CardBody>
      </Card>
    </>
  );
}
