import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Billing used to be a project setting. A plan now belongs to an account and
 * lives in the account popup (Your account → Billing); old links land there.
 */
export default async function OldBillingPage({ params, searchParams }: { params: Promise<{ project: string }>; searchParams: SearchParams }) {
  const [{ project }, sp] = await Promise.all([params, searchParams]);
  const checkout = typeof sp.checkout === "string" ? `&checkout=${encodeURIComponent(sp.checkout)}` : "";
  redirect(`/app/${project}/knowledge?account=billing${checkout}`);
}
