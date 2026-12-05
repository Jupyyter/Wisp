import { and, eq, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { embeddingConfig } from "@/lib/ai/embedding";
import { env } from "@/lib/env";

export const LEASE_SECONDS = 120;

/** Chunking parameters sent to the worker (kept here so the app owns them). */
export const CHUNKING = { maxChars: 1800, overlapChars: 200 };

/**
 * Leases the next runnable ingest job using `FOR UPDATE SKIP LOCKED`, which
 * lets many workers poll the same table without ever handing out the same job
 * twice. Jobs whose lease expired (worker crashed) become runnable again.
 */
export async function leaseNextJob(workerId: string) {
  const result = await db.execute<{
    id: string;
    source_id: string;
    workspace_id: string;
    attempts: number;
  }>(dsql`
    UPDATE ingest_jobs
    SET status = 'leased',
        leased_by = ${workerId},
        lease_expires_at = now() + make_interval(secs => ${LEASE_SECONDS}),
        attempts = attempts + 1,
        updated_at = now()
    WHERE id = (
      SELECT id FROM ingest_jobs
      WHERE (status = 'queued' AND (lease_expires_at IS NULL OR lease_expires_at < now()))
         OR (status = 'leased' AND lease_expires_at < now())
      ORDER BY created_at
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING id, source_id, workspace_id, attempts
  `);

  const job = result.rows[0];
  if (!job) return null;

  const source = await db.query.sources.findFirst({
    where: eq(schema.sources.id, job.source_id),
  });
  if (!source) return null;

  await db
    .update(schema.sources)
    .set({ status: "processing", error: null, updatedAt: new Date() })
    .where(eq(schema.sources.id, source.id));

  return {
    id: job.id,
    sourceId: source.id,
    workspaceId: job.workspace_id,
    attempt: job.attempts,
    source: {
      type: source.type as "pdf" | "url" | "text",
      name: source.name,
      url: source.url,
      content: source.content,
      hasFile: Boolean(source.filePath),
    },
    embedding: embeddingConfig(),
    chunking: CHUNKING,
    leaseSeconds: LEASE_SECONDS,
  };
}

export type WorkerChunk = {
  idx: number;
  content: string;
  tokenCount: number;
  meta?: { page?: number; heading?: string };
  embedding: number[];
};

export async function completeJob(jobId: string, body: { chunks: WorkerChunk[]; charCount: number }) {
  const job = await db.query.ingestJobs.findFirst({ where: eq(schema.ingestJobs.id, jobId) });
  if (!job) return { ok: false as const, error: "job not found" };
  if (job.status !== "leased") return { ok: false as const, error: `job is ${job.status}` };

  const dims = embeddingConfig().dimensions;
  for (const c of body.chunks) {
    if (!Array.isArray(c.embedding) || c.embedding.length !== dims) {
      return { ok: false as const, error: `chunk ${c.idx} has ${c.embedding?.length ?? 0} dims, expected ${dims}` };
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.chunks).where(eq(schema.chunks.sourceId, job.sourceId));
    const BATCH = 50;
    for (let i = 0; i < body.chunks.length; i += BATCH) {
      const slice = body.chunks.slice(i, i + BATCH);
      if (slice.length === 0) continue;
      await tx.insert(schema.chunks).values(
        slice.map((c) => ({
          sourceId: job.sourceId,
          workspaceId: job.workspaceId,
          idx: c.idx,
          content: c.content,
          tokenCount: c.tokenCount,
          meta: c.meta ?? {},
          embedding: c.embedding,
        })),
      );
    }
    await tx
      .update(schema.sources)
      .set({
        status: "ready",
        error: null,
        chunkCount: body.chunks.length,
        charCount: body.charCount,
        embeddingSpace: env.embeddingSpace,
        updatedAt: new Date(),
      })
      .where(eq(schema.sources.id, job.sourceId));
    await tx
      .update(schema.ingestJobs)
      .set({ status: "done", updatedAt: new Date(), leaseExpiresAt: null })
      .where(eq(schema.ingestJobs.id, jobId));
  });

  return { ok: true as const };
}

export async function failJob(jobId: string, error: string, retryable: boolean) {
  const job = await db.query.ingestJobs.findFirst({ where: eq(schema.ingestJobs.id, jobId) });
  if (!job) return { ok: false as const, error: "job not found" };

  const exhausted = !retryable || job.attempts >= job.maxAttempts;
  const backoffSeconds = Math.min(300, 10 * 2 ** job.attempts);

  await db.transaction(async (tx) => {
    await tx
      .update(schema.ingestJobs)
      .set({
        status: exhausted ? "failed" : "queued",
        lastError: error.slice(0, 2000),
        // for queued jobs this column doubles as "not before"
        leaseExpiresAt: exhausted ? null : new Date(Date.now() + backoffSeconds * 1000),
        updatedAt: new Date(),
      })
      .where(eq(schema.ingestJobs.id, jobId));
    await tx
      .update(schema.sources)
      .set({
        status: exhausted ? "failed" : "queued",
        error: error.slice(0, 2000),
        updatedAt: new Date(),
      })
      .where(eq(schema.sources.id, job.sourceId));
  });

  return { ok: true as const, retryAt: exhausted ? null : backoffSeconds };
}

export async function heartbeatJob(jobId: string, workerId: string) {
  const res = await db
    .update(schema.ingestJobs)
    .set({ leaseExpiresAt: new Date(Date.now() + LEASE_SECONDS * 1000), updatedAt: new Date() })
    .where(
      and(
        eq(schema.ingestJobs.id, jobId),
        eq(schema.ingestJobs.status, "leased"),
        eq(schema.ingestJobs.leasedBy, workerId),
      ),
    )
    .returning({ id: schema.ingestJobs.id });
  return res.length > 0;
}

export async function enqueueIngest(sourceId: string, workspaceId: string) {
  // Replace any job that has not started yet so re-index clicks do not pile up.
  await db
    .delete(schema.ingestJobs)
    .where(and(eq(schema.ingestJobs.sourceId, sourceId), eq(schema.ingestJobs.status, "queued")));
  await db.insert(schema.ingestJobs).values({ sourceId, workspaceId });
  await db
    .update(schema.sources)
    .set({ status: "queued", error: null, updatedAt: new Date() })
    .where(eq(schema.sources.id, sourceId));
}
