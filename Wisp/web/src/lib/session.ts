import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/**
 * Reads the Better Auth session from the request cookies, once per request.
 * Must be called from a component/route that is allowed to read request data
 * (i.e. inside a Suspense boundary when Cache Components is enabled).
 */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>["user"];

/** The signed-in user, or a redirect to /login. */
export async function requireUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login?reason=signed-out");
  return session.user;
}
