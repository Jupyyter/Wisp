import { and, cosineDistance, desc, eq, gt, isNull, or, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { embedQuery } from "./embedding";

export type RetrievedChunk = {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  content: string;
  score: number;
  page?: number;
};

/**
 * Vector search over a workspace's chunks.
 * Returns the top-k chunks ordered by cosine similarity (1 = identical).
 *
 * The workspace filter is part of the SQL so tenants can never see each
 * other's data; pgvector (0.8+) uses iterative HNSW scans to satisfy filtered
 * queries efficiently.
 */
export async function retrieve(
  workspaceId: string,
  query: string,
  k = 6,
  minScore = 0.05,
): Promise<RetrievedChunk[]> {
  const vector = await embedQuery(query);
  const similarity = dsql<number>`1 - (${cosineDistance(schema.chunks.embedding, vector)})`;

  const rows = await db
    .select({
      chunkId: schema.chunks.id,
      sourceId: schema.chunks.sourceId,
      sourceName: schema.sources.name,
      content: schema.chunks.content,
      meta: schema.chunks.meta,
      score: similarity,
    })
    .from(schema.chunks)
    .innerJoin(schema.sources, eq(schema.sources.id, schema.chunks.sourceId))
    .where(
      and(
        eq(schema.chunks.workspaceId, workspaceId),
        // Never compare vectors from different embedding models: sources indexed
        // under another configuration are ignored until they are re-indexed.
        or(isNull(schema.sources.embeddingSpace), eq(schema.sources.embeddingSpace, env.embeddingSpace)),
        gt(similarity, minScore),
      ),
    )
    .orderBy((t) => desc(t.score))
    .limit(k);

  return rows.map((r) => ({
    chunkId: r.chunkId,
    sourceId: r.sourceId,
    sourceName: r.sourceName,
    content: r.content,
    score: Number(r.score),
    page: r.meta?.page,
  }));
}
