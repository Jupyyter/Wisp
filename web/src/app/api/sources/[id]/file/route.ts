import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { authorize } from "@/lib/chatbots";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** RFC 5987 filename so non-ASCII names survive the header. */
function disposition(name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * GET /api/sources/:id/file — the original of an uploaded source (the PDF, or
 * the pasted text). Only people who manage the chatbot it belongs to can read it.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "not found" }, { status: 404 });

  const source = await db.query.sources.findFirst({ where: eq(schema.sources.id, id) });
  if (!source) return Response.json({ error: "not found" }, { status: 404 });
  // Everyone who manages the chatbot may read its sources (agents included).
  const auth = await authorize(source.chatbotId);
  if (!auth.ok) return Response.json({ error: auth.status === 401 ? "unauthorized" : "not found" }, { status: auth.status === 401 ? 401 : 404 });

  const common = { "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" };

  if (source.type === "text" && source.content !== null) {
    const name = /\.(txt|md|markdown)$/i.test(source.name) ? source.name : `${source.name}.txt`;
    return new Response(source.content, {
      headers: { ...common, "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": disposition(name) },
    });
  }

  if (source.type === "pdf" && source.filePath) {
    const root = path.resolve(env.uploadDir);
    const abs = path.resolve(root, source.filePath);
    if (!abs.startsWith(root + path.sep)) return Response.json({ error: "not found" }, { status: 404 });
    try {
      const bytes = await readFile(abs);
      return new Response(new Uint8Array(bytes), {
        headers: { ...common, "Content-Type": "application/pdf", "Content-Disposition": disposition(source.name) },
      });
    } catch {
      return Response.json({ error: "The uploaded file is no longer on the server." }, { status: 404 });
    }
  }

  return Response.json({ error: "This source has no file." }, { status: 404 });
}
