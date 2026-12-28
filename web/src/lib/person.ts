import "server-only";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { planOf } from "@/lib/billing";
import type { PlanId } from "@/lib/plans";
import { getSession } from "@/lib/session";

/** What the menu shows of the person who is signed in. */
export type Person = { name: string; email: string; image: string | null; plan: PlanId };

/**
 * Whoever is signed in, for the pages anybody can open; null for a visitor.
 * Looked up once per request. Await it inside a Suspense boundary, or hand the
 * promise to something that is in one.
 */
export const currentPerson = cache(async (): Promise<Person | null> => {
  try {
    const session = await getSession();
    if (!session) return null;
    const { id, name, email, image } = session.user;
    return { name, email, image: image ?? null, plan: await planOf(id) };
  } catch (error) {
    unstable_rethrow(error); // Next.js's own way of saying that a page is being prerendered
    // The public pages don't need the database for anything else, so they stay up without it.
    console.error("[wisp] couldn't look up who is signed in:", error);
    return null;
  }
});
