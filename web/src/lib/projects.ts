import "server-only";
import { rm } from "node:fs/promises";
import path from "node:path";
import { and, asc, count, eq, inArray, type SQL } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { removeStoredPicture } from "@/lib/pictures";
import { generatePublicKey, randomSuffix, slugify } from "@/lib/ids";
import { can, toRole, type Permission, type Role } from "@/lib/permissions";
import { getSession, requireUser, type SessionUser } from "@/lib/session";

/**
 * Projects. In the database a project is a row of `workspaces`; everything a
 * project holds (sources, conversations, the assistant, API keys) hangs off its
 * id. An account can own as many projects as its plan allows and belong to
 * any number of other people's; what it may do in each one depends on its
 * role there (see lib/permissions.ts). A project runs on its owner's plan.
 */

/** Cookie that remembers the project someone last opened, so /app can go straight back to it. */
export const LAST_PROJECT_COOKIE = "wisp.project";

/** Path segments under /app that are pages of their own, so no project may use them as its address. */
export const RESERVED_SLUGS = new Set([
  "new",
  "projects",
  "plans",
  "account",
  "join",
  "invite",
  "settings",
  "billing",
  "sources",
  "conversations",
  "playground",
  "knowledge",
  "inbox",
  "api",
  "app",
]);

export type Project = schema.Workspace & { role: Role };
export type ProjectContext = { user: SessionUser; project: Project; bot: schema.Bot };

/* ------------------------------------------------------------------ */
/* Looking projects up                                                 */
/* ------------------------------------------------------------------ */

async function findMembership(userId: string, where: SQL) {
  const [row] = await db
    .select({ workspace: schema.workspaces, role: schema.memberships.role, bot: schema.bots })
    .from(schema.memberships)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.memberships.workspaceId))
    .leftJoin(schema.bots, eq(schema.bots.workspaceId, schema.workspaces.id))
    .where(and(eq(schema.memberships.userId, userId), where))
    .limit(1);
  if (!row) return null;
  // Every project is created with its assistant; recreate it if it ever went missing.
  const bot = row.bot ?? (await ensureBot(row.workspace.id));
  return { project: { ...row.workspace, role: toRole(row.role) } satisfies Project, bot };
}

async function ensureBot(workspaceId: string) {
  await db.insert(schema.bots).values({ workspaceId, publicKey: generatePublicKey() }).onConflictDoNothing();
  const bot = await db.query.bots.findFirst({ where: eq(schema.bots.workspaceId, workspaceId) });
  if (!bot) throw new Error("Could not create the project's assistant");
  return bot;
}

/** A project the user belongs to, by its address (slug). Memoised per request. */
export const projectBySlug = cache(async (userId: string, slug: string) => findMembership(userId, eq(schema.workspaces.slug, slug)));

/** A project the user belongs to, by id. Memoised per request. */
export const projectById = cache(async (userId: string, id: string) => {
  if (!UUID.test(id)) return null;
  return findMembership(userId, eq(schema.workspaces.id, id));
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A project address from the URL; a malformed escape (`%E0`) simply matches no project. */
export function decodeSlug(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return "";
  }
}

/**
 * For pages under /app/[project]: the signed-in user and the project at that
 * address. Someone who isn't a member gets the not-found page, exactly as if
 * the project didn't exist.
 */
export async function requireProject(slug: string): Promise<ProjectContext> {
  const user = await requireUser();
  const found = await projectBySlug(user.id, decodeSlug(slug));
  if (!found) notFound();
  return { user, ...found };
}

export type Authorized = { ok: true; ctx: ProjectContext } | { ok: false; error: string; status: number };

const DENIED: Record<Permission, string> = {
  "inbox.reply": "You can't answer conversations in this project.",
  "sources.manage": "Only owners and admins can change the knowledge base.",
  "settings.manage": "Only owners and admins can change the project's settings.",
  "members.manage": "Only owners and admins can manage members and invite links.",
  "project.rename": "Only owners and admins can rename the project.",
  "project.delete": "Only the project's owner can delete it.",
};

/**
 * For server actions and route handlers: checks that the signed-in user
 * belongs to the project and, optionally, that their role allows `permission`.
 */
export async function authorize(projectId: unknown, permission?: Permission): Promise<Authorized> {
  const session = await getSession();
  if (!session) return { ok: false, error: "You are signed out. Sign in again.", status: 401 };
  if (typeof projectId !== "string") return { ok: false, error: "Project not found.", status: 404 };
  const found = await projectById(session.user.id, projectId);
  if (!found) return { ok: false, error: "Project not found, or you are no longer a member.", status: 404 };
  if (permission && !can(found.project.role, permission)) return { ok: false, error: DENIED[permission], status: 403 };
  return { ok: true, ctx: { user: session.user, ...found } };
}

export type ProjectSummary = {
  id: string;
  slug: string;
  name: string;
  role: Role;
  image: string | null;
  accentColor: string;
  /** Conversations waiting for a person. */
  waiting: number;
};

/** Every project the user belongs to, oldest membership first. */
export const listProjects = cache(async (userId: string): Promise<ProjectSummary[]> => {
  const rows = await db
    .select({
      id: schema.workspaces.id,
      slug: schema.workspaces.slug,
      name: schema.workspaces.name,
      image: schema.workspaces.image,
      role: schema.memberships.role,
      accentColor: schema.bots.accentColor,
    })
    .from(schema.memberships)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.memberships.workspaceId))
    .leftJoin(schema.bots, eq(schema.bots.workspaceId, schema.workspaces.id))
    .where(eq(schema.memberships.userId, userId))
    .orderBy(asc(schema.memberships.createdAt));
  if (rows.length === 0) return [];

  const waiting = await db
    .select({ id: schema.conversations.workspaceId, n: count() })
    .from(schema.conversations)
    .where(
      and(
        inArray(
          schema.conversations.workspaceId,
          rows.map((r) => r.id),
        ),
        eq(schema.conversations.status, "handoff"),
      ),
    )
    .groupBy(schema.conversations.workspaceId);
  const waitingBy = new Map(waiting.map((w) => [w.id, Number(w.n)]));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    role: toRole(r.role),
    image: r.image,
    accentColor: r.accentColor ?? "#6d5dfc",
    waiting: waitingBy.get(r.id) ?? 0,
  }));
});

/** The project /app should open: the one opened last, else the first one. Null when there is none. */
export async function defaultProject(userId: string) {
  const projects = await listProjects(userId);
  if (projects.length === 0) return null;
  const last = (await cookies()).get(LAST_PROJECT_COOKIE)?.value;
  return projects.find((p) => p.slug === last) ?? projects[0];
}

/* ------------------------------------------------------------------ */
/* Creating and deleting                                               */
/* ------------------------------------------------------------------ */

export const PROJECT_NAME_MAX = 60;

/** A free address for a new project: the name itself when nobody has it, otherwise the name plus a short suffix. */
async function uniqueSlug(name: string) {
  const base = slugify(name) || "project";
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = attempt === 0 && !RESERVED_SLUGS.has(base) ? base : `${base}-${randomSuffix(attempt < 3 ? 4 : 8)}`;
    const taken = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.slug, candidate), columns: { id: true } });
    if (!taken) return candidate;
  }
  throw new Error("Could not find a free address for the project");
}

/** Creates a project owned by `userId`, with its assistant. */
export async function createProject(userId: string, name: string) {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, PROJECT_NAME_MAX);
  const slug = await uniqueSlug(clean);
  return db.transaction(async (tx) => {
    const [ws] = await tx.insert(schema.workspaces).values({ name: clean, slug }).returning();
    await tx.insert(schema.memberships).values({ workspaceId: ws.id, userId, role: "owner" });
    await tx.insert(schema.bots).values({ workspaceId: ws.id, publicKey: generatePublicKey(), name: "Assistant" });
    return ws;
  });
}

/** Deletes a project and everything in it (the database cascades), plus its uploaded files. */
export async function deleteProjectData(workspaceId: string) {
  const [gone] = await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId)).returning({ image: schema.workspaces.image });
  await removeStoredPicture(gone?.image);
  const dir = path.resolve(env.uploadDir, workspaceId);
  if (dir.startsWith(path.resolve(env.uploadDir) + path.sep)) await rm(dir, { recursive: true, force: true }).catch(() => {});
}
