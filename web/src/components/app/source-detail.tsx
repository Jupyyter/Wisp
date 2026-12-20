import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Pane, PaneBar } from "@/components/app/panes";
import { SourceActions, SourceIcon } from "@/components/app/source-actions";
import { WayLink } from "@/components/app/way";
import { buttonClass } from "@/components/ui/button";
import { Knot } from "@/components/ui/knot";
import { Notice } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/time";
import { db, schema } from "@/lib/db";
import { isStale, passageCitations } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

const PASSAGES_SHOWN = 60;

const KIND: Record<string, string> = { pdf: "PDF", url: "Web page", text: "Text" };

type Passage = { id: string; idx: number; page: number | null; repeated: string | null; paragraphs: string[] };

/**
 * Passages overlap a little, so that a sentence on the edge between two is
 * whole in at least one: each begins with the last words of the one before.
 * Reading the document, those words are shown faintly rather than twice.
 */
function toPassages(chunks: { id: string; idx: number; content: string; meta: { page?: number } | null }[]): Passage[] {
  return chunks.map((c, i) => {
    const paragraphs = c.content.split(/\n{2,}/);
    const before = chunks[i - 1]?.content;
    const repeated = before && paragraphs.length > 1 && before.endsWith(paragraphs[0]) ? paragraphs[0] : null;
    return { id: c.id, idx: c.idx, page: c.meta?.page ?? null, repeated, paragraphs: repeated ? paragraphs.slice(1) : paragraphs };
  });
}

/** The text has no formatting of its own; a short line that doesn't end like a sentence is a heading. */
const isHeading = (t: string) => t.length < 70 && !/[.!?:;,]$/.test(t);

/**
 * One source of the knowledge base: the right pane. The document as the
 * assistant knows it: its pages, divided into the numbered passages that
 * answers point at.
 */
export async function SourceDetail({
  chatbotId,
  base,
  id,
  canManage,
  className,
}: {
  chatbotId: string;
  /** The knowledge base's address. */
  base: string;
  id: string;
  canManage: boolean;
  className?: string;
}) {
  const [source, chunks, cited] = await Promise.all([
    db.query.sources.findFirst({ where: and(eq(schema.sources.id, id), eq(schema.sources.chatbotId, chatbotId)) }),
    db
      .select({ id: schema.chunks.id, idx: schema.chunks.idx, content: schema.chunks.content, meta: schema.chunks.meta })
      .from(schema.chunks)
      .where(and(eq(schema.chunks.sourceId, id), eq(schema.chunks.chatbotId, chatbotId)))
      .orderBy(asc(schema.chunks.idx))
      .limit(PASSAGES_SHOWN),
    passageCitations(chatbotId, id),
  ]);
  if (!source) notFound();

  const busy = source.status === "queued" || source.status === "processing";
  const file = source.type === "pdf" ? Boolean(source.filePath) : source.type === "text";
  const open = source.type === "url" ? source.url : file ? `/api/sources/${source.id}/file` : null;

  // A PDF's passages are laid out on its pages; everything else is one sheet.
  const sheets: { page: number | null; passages: Passage[] }[] = [];
  for (const p of toPassages(chunks)) {
    const last = sheets[sheets.length - 1];
    if (last && last.page === p.page) last.passages.push(p);
    else sheets.push({ page: p.page, passages: [p] });
  }

  return (
    <Pane className={cn("flex-1", className)} aria-label="Document">
      <PaneBar className="justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <WayLink href={base} aria-label="All sources" className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-xl text-fg-2 hover:bg-surface-3 lg:hidden">
            <ArrowLeft className="size-5" strokeWidth={2} />
          </WayLink>
          <SourceIcon type={source.type} className="hidden sm:flex" />
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-[640] leading-snug tracking-[-0.01em] text-fg" title={source.name}>
              {source.name}
            </h2>
            <p className="truncate text-sm text-fg-3">
              {KIND[source.type] ?? source.type}
              {source.chunkCount > 0 && `, ${source.chunkCount === 1 ? "1 passage" : `${source.chunkCount} passages`}`}, added <LocalTime value={source.createdAt.toISOString()} mode="ago" />
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {open && (
            <a href={open} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "outline", size: "sm", className: "mr-1" })}>
              {source.type === "pdf" ? "Open PDF" : source.type === "url" ? "Open page" : "Open text"} <ArrowUpRight className="size-4" />
            </a>
          )}
          {canManage && <SourceActions chatbotId={chatbotId} id={source.id} name={source.name} base={base} busy={busy} />}
        </div>
      </PaneBar>

      {/* Focusable, so the keyboard can scroll it: there may be nothing else in here to focus. */}
      <div className="wallpaper inside flex min-h-0 flex-1 flex-col">
      <div
        tabIndex={0}
        role="region"
        aria-label="Passages"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-brand-ring sm:px-6 md:py-8"
      >
        <div className="mx-auto max-w-[52rem] space-y-6">
          {source.status === "failed" && (
            <Notice tone="danger">
              <strong className="font-[650]">Indexing failed.</strong> {source.error}
            </Notice>
          )}
          {isStale(source) && <Notice tone="warn">This source was indexed with a different embedding model, so search ignores it until it is re-indexed.</Notice>}
          {chunks.length === 0 && source.status !== "failed" && (
            <p className="sheet px-6 py-5 text-base text-fg-2">{busy ? "Still being indexed. The passages appear here in a moment." : "Nothing has been indexed for this source."}</p>
          )}

          {sheets.map((sheet, i) => (
            <section key={i} aria-label={sheet.page ? `Page ${sheet.page}` : "Text"}>
              {sheet.page && <p className="mb-2 px-1 text-sm font-[560] text-fg-2">Page {sheet.page}</p>}
              <ol className="sheet space-y-8 px-4 py-7 sm:px-9 sm:py-10">
                {sheet.passages.map((p) => {
                  const n = cited.get(p.id) ?? 0;
                  return (
                    <li key={p.id} id={`passage-${p.idx + 1}`} className="grid scroll-mt-10 grid-cols-[1.875rem_minmax(0,1fr)] gap-x-4 target:[&_.passage]:bg-mark">
                      {/* Filled once an answer has pointed at it. */}
                      <Knot tone={n > 0 ? "brand" : "neutral"} filled={n > 0} className="size-[1.875rem] text-sm" title={n > 0 ? `Cited ${n === 1 ? "once" : `${n} times`} in the last 30 days` : "Not cited in the last 30 days"}>
                        {p.idx + 1}
                      </Knot>
                      <div className="passage space-y-3">
                        {p.repeated && (
                          <p className="text-[15px] text-fg-4" title={`Also the end of passage ${p.idx}`}>
                            …{p.repeated}
                          </p>
                        )}
                        {p.paragraphs.map((t, j) => (
                          <p key={j} className={isHeading(t) ? "font-semibold" : undefined}>
                            {t}
                          </p>
                        ))}
                        {/* With a single passage the list already says it. */}
                        {n > 0 && source.chunkCount > 1 && <p className="w-fit rounded-full bg-brand-soft px-3 py-1 font-sans text-sm font-[600] text-brand-text">Cited {n === 1 ? "once" : `${n} times`}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}

          {source.chunkCount > chunks.length && chunks.length > 0 && (
            <p className="px-1 text-sm text-fg-2">
              Showing the first {chunks.length} of {source.chunkCount} passages.
            </p>
          )}
        </div>
      </div>
      </div>
    </Pane>
  );
}
