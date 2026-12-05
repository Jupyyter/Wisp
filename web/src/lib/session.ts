import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { bootstrapWorkspaceForUser, getWorkspaceForUser } from "@/lib/workspace";

/**
 * Reads the Better Auth session from the request cookies.
 * Must be called from a component/route that is allowed to read request data
 * (i.e. inside a Suspense boundary when Cache Components is enabled).
 */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * Loads the user's workspace, creating one if the sign-up hook never ran
 * (self-healing beats bouncing a signed-in user back to /login).
 */
async function workspaceOrBootstrap(userId: string, name: string) {
  let workspace = await getWorkspaceForUser(userId);
  if (!workspace || !workspace.bot) {
    await bootstrapWorkspaceForUser(userId, name);
    workspace = await getWorkspaceForUser(userId);
  }
  if (!workspace?.bot) throw new Error("Could not create a workspace for this user");
  return { ...workspace, bot: workspace.bot };
}

/** Resolves the current user + workspace + bot or redirects to /login. */
export async function requireContext() {
  const session = await getSession();
  if (!session) redirect("/login?reason=signed-out");
  const workspace = await workspaceOrBootstrap(session.user.id, session.user.name);
  return { user: session.user, workspace, bot: workspace.bot };
}

/** Same as requireContext but returns null instead of redirecting (for route handlers). */
export async function getContext() {
  const session = await getSession();
  if (!session) return null;
  const workspace = await workspaceOrBootstrap(session.user.id, session.user.name);
  return { user: session.user, workspace, bot: workspace.bot };
}
