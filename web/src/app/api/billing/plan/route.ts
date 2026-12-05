import { changePlan } from "@/lib/billing";
import { getContext } from "@/lib/session";

/**
 * POST /api/billing/plan  { plan: "free" | "pro" }
 * Used by the "Adjust plan" dialog. Depending on the billing mode it either
 * returns a Stripe Checkout URL to redirect to, or applies the change directly.
 */
export async function POST(req: Request) {
  const ctx = await getContext();
  if (!ctx) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (ctx.workspace.role !== "owner") {
    return Response.json({ ok: false, error: "Only the workspace owner can change the plan." }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as { plan?: string } | null;
  if (body?.plan !== "free" && body?.plan !== "pro") {
    return Response.json({ ok: false, error: "plan must be \"free\" or \"pro\"" }, { status: 400 });
  }

  try {
    const result = await changePlan(ctx.workspace, ctx.user.email, body.plan);
    return Response.json(result, { status: result.ok ? 200 : 409 });
  } catch (err) {
    console.error("[billing] plan change failed", err);
    return Response.json({ ok: false, error: err instanceof Error ? err.message : "Stripe error" }, { status: 502 });
  }
}
