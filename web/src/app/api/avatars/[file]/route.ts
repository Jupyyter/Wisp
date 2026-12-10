import { readFile } from "node:fs/promises";
import path from "node:path";
import { AVATAR_NAME, avatarDir } from "@/lib/avatars";

const TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

/**
 * GET /api/avatars/:file — a profile picture uploaded on the account page.
 * Teammates see each other's pictures, so these are public; every upload gets
 * a new random name, which is why they can be cached forever.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  if (!AVATAR_NAME.test(file)) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(avatarDir(), file));
    const ext = file.split(".").pop() as keyof typeof TYPES;
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": TYPES[ext],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
