"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/actions";
import { db, schema } from "@/lib/db";
import { removeStoredPicture, storePicture } from "@/lib/pictures";
import { getSession } from "@/lib/session";

/** Account settings → Profile: a new profile picture (already cropped and resized by the browser). */
export async function uploadAvatar(formData: FormData): Promise<ActionResult<{ image: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  const stored = await storePicture(formData);
  if (!stored.ok) return stored;

  await db.update(schema.user).set({ image: stored.image, updatedAt: new Date() }).where(eq(schema.user.id, session.user.id));
  await removeStoredPicture(session.user.image);
  revalidatePath("/app", "layout");
  return { ok: true, data: { image: stored.image } };
}

export async function removeAvatar(): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again." };
  await db.update(schema.user).set({ image: null, updatedAt: new Date() }).where(eq(schema.user.id, session.user.id));
  await removeStoredPicture(session.user.image);
  revalidatePath("/app", "layout");
  return { ok: true };
}
