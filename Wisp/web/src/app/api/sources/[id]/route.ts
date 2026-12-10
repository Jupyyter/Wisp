import { rm } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueueIngest } from "@/lib/jobs";
import { authorize } from "@/lib/projects";

type Ctx = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The source, if the signed-in person may change the knowledge base of its project. */
async function manageableSource(id: string) {
  if (!UUID.test(id)) return { ok: false as const, error: "not found", status: 404 };
  const source = await db.query.sources.findFirst({ where: eq(schema.sources.id, id) });
  if (!source) return { ok: false as const, error: "not found", status: 404 };
  const auth = await authorize(source.workspaceId, "sources.manage");
  if (!auth.ok) return { ok: false as const, error: auth.status === 404 ? "not found" : auth.error, status: auth.status };
  return { ok: true as const, source };
}

/** DELETE /api/sources/:id — removes the source, its chunks and its file. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const found = await manageableSource((await ctx.params).id);
  if (!found.ok) return Response.json({ error: found.error }, { status: found.status });
  const { source } = found;

  await db.delete(schema.sources).where(eq(schema.sources.id, source.id)); // cascades chunks + jobs
  if (source.filePath) {
    await rm(path.resolve(env.uploadDir, source.filePath), { force: true }).catch(() => {});
  }
  return Response.json({ ok: true });
}

/** POST /api/sources/:id — re-index (queues a new ingest job). */
export async function POST(_req: Request, ctx: Ctx) {
  const found = await manageableSource((await ctx.params).id);
  if (!found.ok) return Response.json({ error: found.error }, { status: found.status });
  await enqueueIngest(found.source.id, found.source.workspaceId);
  return Response.json({ ok: true });
}
