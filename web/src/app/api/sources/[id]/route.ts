import { rm } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueueIngest } from "@/lib/jobs";
import { getContext } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

async function ownedSource(id: string, workspaceId: string) {
  return db.query.sources.findFirst({
    where: and(eq(schema.sources.id, id), eq(schema.sources.workspaceId, workspaceId)),
  });
}

/** DELETE /api/sources/:id — removes the source, its chunks and its file. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const c = await getContext();
  if (!c) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const source = await ownedSource(id, c.workspace.id);
  if (!source) return Response.json({ error: "not found" }, { status: 404 });

  await db.delete(schema.sources).where(eq(schema.sources.id, id)); // cascades chunks + jobs
  if (source.filePath) {
    await rm(path.resolve(env.uploadDir, source.filePath), { force: true }).catch(() => {});
  }
  return Response.json({ ok: true });
}

/** POST /api/sources/:id — re-index (queues a new ingest job). */
export async function POST(_req: Request, ctx: Ctx) {
  const c = await getContext();
  if (!c) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const source = await ownedSource(id, c.workspace.id);
  if (!source) return Response.json({ error: "not found" }, { status: 404 });
  await enqueueIngest(source.id, c.workspace.id);
  return Response.json({ ok: true });
}
