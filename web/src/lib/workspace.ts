import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { generatePublicKey, slugify } from "@/lib/ids";

/**
 * Creates the default workspace + bot for a freshly registered user.
 * Called from the Better Auth `user.create.after` hook.
 */
export async function bootstrapWorkspaceForUser(userId: string, name: string) {
  const existing = await db.query.memberships.findFirst({
    where: eq(schema.memberships.userId, userId),
  });
  if (existing) return;

  const base = slugify(name || "workspace") || "workspace";
  const slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;

  await db.transaction(async (tx) => {
    const [ws] = await tx
      .insert(schema.workspaces)
      .values({ name: `${name || "My"}'s workspace`, slug })
      .returning();

    await tx.insert(schema.memberships).values({
      workspaceId: ws.id,
      userId,
      role: "owner",
    });

    await tx.insert(schema.bots).values({
      workspaceId: ws.id,
      publicKey: generatePublicKey(),
      name: "Assistant",
    });
  });
}

/** Returns the first workspace the user belongs to, with its bot. */
export async function getWorkspaceForUser(userId: string) {
  const membership = await db.query.memberships.findFirst({
    where: eq(schema.memberships.userId, userId),
    with: { workspace: { with: { bot: true } } },
    orderBy: (m, { asc }) => [asc(m.createdAt)],
  });
  if (!membership) return null;
  return { ...membership.workspace, role: membership.role };
}
