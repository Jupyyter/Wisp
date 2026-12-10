import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/** Validates the shared secret the Go worker sends on every internal call. */
export function isWorkerAuthorized(req: Request) {
  const given = req.headers.get("x-worker-secret") ?? "";
  const expected = env.workerSecret;
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}
