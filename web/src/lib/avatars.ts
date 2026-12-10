import path from "node:path";
import { env } from "@/lib/env";

/** Pictures uploaded to this server (people and projects) are stored in UPLOAD_DIR/avatars and served from here. */
export const AVATAR_PREFIX = "/api/avatars/";

export const AVATAR_NAME = /^[a-z0-9]{16,40}\.(png|jpg|webp)$/;

export function avatarDir() {
  return path.resolve(env.uploadDir, "avatars");
}

/** The stored file behind a user's `image`, when it is one of ours. */
export function avatarFile(image: string | null | undefined) {
  if (!image?.startsWith(AVATAR_PREFIX)) return null;
  const name = image.slice(AVATAR_PREFIX.length);
  return AVATAR_NAME.test(name) ? name : null;
}
