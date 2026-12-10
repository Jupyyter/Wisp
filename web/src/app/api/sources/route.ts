import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { checkSourceQuota } from "@/lib/billing";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueueIngest } from "@/lib/jobs";
import { authorize } from "@/lib/projects";

const MAX_PDF_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_CHARS = 500_000;
const TEXT_EXTENSIONS = [".txt", ".md", ".markdown"];

function fail(error: string, status = 400, code?: string) {
  return Response.json({ error, code }, { status });
}

/**
 * POST /api/sources  (multipart/form-data, with projectId) — adds ONE source to a project and queues it for indexing.
 *   type=file + file   a PDF, or a .txt / .md file
 *   type=url  + url    a web page (Google Docs links are converted by the worker)
 *   type=text + name + content
 * The dashboard calls this once per file / URL so each gets its own status.
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const auth = await authorize(form.get("projectId"), "sources.manage");
  if (!auth.ok) return fail(auth.error, auth.status);

  const quotaError = await checkSourceQuota(auth.ctx.project.id, auth.ctx.user.id);
  if (quotaError) return fail(quotaError, 402, "quota");

  const type = String(form.get("type") ?? "");
  const workspaceId = auth.ctx.project.id;

  if (type === "file" || type === "pdf") {
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Choose a file to upload.");
    const lower = file.name.toLowerCase();

    if (lower.endsWith(".pdf") || file.type === "application/pdf") {
      if (file.size === 0) return fail(`${file.name} is empty.`);
      if (file.size > MAX_PDF_BYTES) return fail(`${file.name} is larger than 25 MB.`, 413);

      const [source] = await db.insert(schema.sources).values({ workspaceId, type: "pdf", name: file.name }).returning();
      const rel = path.join(workspaceId, `${source.id}.pdf`);
      const abs = path.resolve(env.uploadDir, rel);
      await mkdir(path.dirname(abs), { recursive: true });
      await writeFile(abs, Buffer.from(await file.arrayBuffer()));
      await db.update(schema.sources).set({ filePath: rel }).where(eq(schema.sources.id, source.id));
      await enqueueIngest(source.id, workspaceId);
      return Response.json({ source: { id: source.id, name: source.name } }, { status: 201 });
    }

    if (TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext)) || file.type.startsWith("text/")) {
      const content = (await file.text()).trim();
      if (content.length < 20) return fail(`${file.name} has too little text to index.`);
      if (content.length > MAX_TEXT_CHARS) return fail(`${file.name} is too long (max 500,000 characters).`, 413);
      const [source] = await db.insert(schema.sources).values({ workspaceId, type: "text", name: file.name, content }).returning();
      await enqueueIngest(source.id, workspaceId);
      return Response.json({ source: { id: source.id, name: source.name } }, { status: 201 });
    }

    return fail(`${file.name}: only PDF, .txt and .md files are supported.`);
  }

  if (type === "url") {
    const url = String(form.get("url") ?? "").trim();
    let parsed: URL;
    try {
      parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("bad protocol");
    } catch {
      return fail(`"${url.slice(0, 80)}" is not a valid http(s) URL.`);
    }
    const isGoogleDoc = parsed.hostname === "docs.google.com" && parsed.pathname.startsWith("/document/");
    const name = isGoogleDoc ? `Google Doc ${parsed.pathname.split("/d/")[1]?.slice(0, 8) ?? ""}`.trim() : (parsed.hostname + parsed.pathname).replace(/\/$/, "");
    const [source] = await db.insert(schema.sources).values({ workspaceId, type: "url", name, url }).returning();
    await enqueueIngest(source.id, workspaceId);
    return Response.json({ source: { id: source.id, name: source.name } }, { status: 201 });
  }

  if (type === "text") {
    const name = String(form.get("name") ?? "").trim().slice(0, 120) || "Pasted text";
    const content = String(form.get("content") ?? "").trim();
    if (content.length < 20) return fail("Paste at least 20 characters.");
    if (content.length > MAX_TEXT_CHARS) return fail("Text is too long (max 500,000 characters).", 413);
    const [source] = await db.insert(schema.sources).values({ workspaceId, type: "text", name, content }).returning();
    await enqueueIngest(source.id, workspaceId);
    return Response.json({ source: { id: source.id, name: source.name } }, { status: 201 });
  }

  return fail("Unknown source type.");
}
