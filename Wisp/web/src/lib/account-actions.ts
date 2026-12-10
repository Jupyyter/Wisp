"use server";

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/actions";
import { AVATAR_PREFIX, avatarDir, avatarFile } from "@/lib/avatars";
import { db, schema } from "@/lib/db";
import { randomSuffix } from "@/lib/ids";
import { getSession } from "@/lib/session";

/** Profile pictures arrive already cropped and resized by the browser; this is a generous ceiling. */
const MAX_AVATAR_BYTES = 1024 * 1024;

/** What the bytes actually are (the file name and the browser's claim are not trusted). */
function sniff(bytes: Uint8Array): "png" | "jpg" | "webp" | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** Deletes a picture this server stored earlier (pictures from Google or GitHub live elsewhere). */
async function removeStored(image: string | null | undefined) {
  const file = avatarFile(image);
  if (file) await rm(path.join(avatarDir(), file), { force: true }).catch(() => {});
}

export async function uploadAvatar(formData: FormData): Promise<ActionResult<{ image: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a picture." };
  if (file.size > MAX_AVATAR_BYTES) return { ok: false, error: "That picture is too large. Try a smaller one." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { ok: false, error: "Use a PNG, JPEG or WebP picture." };

  const name = `${randomSuffix(24)}.${kind}`;
  await mkdir(avatarDir(), { recursive: true });
  await writeFile(path.join(avatarDir(), name), bytes);

  const image = `${AVATAR_PREFIX}${name}`;
  await db.update(schema.user).set({ image, updatedAt: new Date() }).where(eq(schema.user.id, session.user.id));
  await removeStored(session.user.image);
  revalidatePath("/app", "layout");
  return { ok: true, data: { image } };
}

export async function removeAvatar(): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  await db.update(schema.user).set({ image: null, updatedAt: new Date() }).where(eq(schema.user.id, session.user.id));
  await removeStored(session.user.image);
  revalidatePath("/app", "layout");
  return { ok: true };
}
