import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { completeJob, failJob, heartbeatJob, type WorkerChunk } from "@/lib/jobs";
import { isWorkerAuthorized, unauthorized } from "@/lib/worker-auth";

type Ctx = { params: Promise<{ id: string; action: string }> };

/** GET /api/internal/jobs/:id/file — streams the uploaded file to the worker. */
export async function GET(req: Request, ctx: Ctx) {
  if (!isWorkerAuthorized(req)) return unauthorized();
  const { id, action } = await ctx.params;
  if (action !== "file") return Response.json({ error: "unknown action" }, { status: 404 });

  const job = await db.query.ingestJobs.findFirst({ where: eq(schema.ingestJobs.id, id) });
  if (!job) return Response.json({ error: "job not found" }, { status: 404 });
  const source = await db.query.sources.findFirst({ where: eq(schema.sources.id, job.sourceId) });
  if (!source?.filePath) return Response.json({ error: "no file" }, { status: 404 });

  const abs = path.resolve(env.uploadDir, source.filePath);
  if (!existsSync(abs)) return Response.json({ error: "file missing on disk" }, { status: 410 });
  const info = await stat(abs);

  const nodeStream = createReadStream(abs);
  return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(info.size),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(source.name)}"`,
    },
  });
}

/** POST /api/internal/jobs/:id/{complete|fail|heartbeat} */
export async function POST(req: Request, ctx: Ctx) {
  if (!isWorkerAuthorized(req)) return unauthorized();
  const { id, action } = await ctx.params;

  if (action === "complete") {
    const body = (await req.json()) as { chunks: WorkerChunk[]; charCount: number };
    const res = await completeJob(id, { chunks: body.chunks ?? [], charCount: body.charCount ?? 0 });
    return Response.json(res, { status: res.ok ? 200 : 409 });
  }
  if (action === "fail") {
    const body = (await req.json()) as { error?: string; retryable?: boolean };
    const res = await failJob(id, body.error ?? "unknown error", body.retryable ?? true);
    return Response.json(res, { status: res.ok ? 200 : 404 });
  }
  if (action === "heartbeat") {
    const body = (await req.json().catch(() => ({}))) as { workerId?: string };
    const ok = await heartbeatJob(id, body.workerId ?? "unknown");
    return Response.json({ ok }, { status: ok ? 200 : 409 });
  }
  return Response.json({ error: "unknown action" }, { status: 404 });
}
