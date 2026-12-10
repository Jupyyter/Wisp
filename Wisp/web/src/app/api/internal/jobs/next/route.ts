import { leaseNextJob } from "@/lib/jobs";
import { isWorkerAuthorized, unauthorized } from "@/lib/worker-auth";

/** Worker endpoint: lease the next ingest job (or `{ job: null }`). */
export async function POST(req: Request) {
  if (!isWorkerAuthorized(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { workerId?: string };
  const job = await leaseNextJob(body.workerId ?? "unknown");
  return Response.json({ job });
}
