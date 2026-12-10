import "server-only";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AVATAR_PREFIX, avatarDir, avatarFile } from "@/lib/avatars";
import { randomSuffix } from "@/lib/ids";

/**
 * Pictures people upload: their profile picture and their projects' pictures.
 * They arrive already cropped to a square and resized in the browser, are
 * stored under UPLOAD_DIR/avatars with a fresh random name each time, and are
 * served by /api/avatars/<name>.
 */

/** A generous ceiling: the browser sends a 256 px square. */
const MAX_PICTURE_BYTES = 1024 * 1024;

/** What the bytes actually are (the file name and the browser's claim are not trusted). */
function sniff(bytes: Uint8Array): "png" | "jpg" | "webp" | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** Stores the `file` field of an upload. Returns its public path, or why it was refused. */
export async function storePicture(formData: FormData): Promise<{ ok: true; image: string } | { ok: false; error: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a picture." };
  if (file.size > MAX_PICTURE_BYTES) return { ok: false, error: "That picture is too large. Try a smaller one." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { ok: false, error: "Use a PNG, JPEG or WebP picture." };

  const name = `${randomSuffix(24)}.${kind}`;
  await mkdir(avatarDir(), { recursive: true });
  await writeFile(path.join(avatarDir(), name), bytes);
  return { ok: true, image: `${AVATAR_PREFIX}${name}` };
}

/** Deletes a picture this server stored earlier (pictures from Google or GitHub live elsewhere). */
export async function removeStoredPicture(image: string | null | undefined) {
  const file = avatarFile(image);
  if (file) await rm(path.join(avatarDir(), file), { force: true }).catch(() => {});
}
