import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";

/** Emails every member of the project that a conversation is waiting for a human. */
export async function notifyHandoff(args: { workspaceId: string; conversationId: string; question: string; reason?: string }) {
  const project = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, args.workspaceId), columns: { name: true, slug: true } });
  if (!project) return;
  const members = await db
    .select({ email: schema.user.email })
    .from(schema.memberships)
    .innerJoin(schema.user, eq(schema.user.id, schema.memberships.userId))
    .where(eq(schema.memberships.workspaceId, args.workspaceId));
  if (members.length === 0) return;

  await sendMail(
    {
      to: members.map((m) => m.email),
      subject: `A customer is waiting for a human in ${project.name}`,
      body: [
        `The assistant of ${project.name} handed a conversation over to the team.`,
        `Customer's last message: "${args.question.slice(0, 500)}"`,
        ...(args.reason ? [`Why: ${args.reason}`] : []),
      ],
      cta: { label: "Open the conversation", url: `${env.appUrl}/app/${project.slug}/inbox/${args.conversationId}` },
      footer: `You get this email because you are a member of ${project.name} on Wisp. The bot stays silent in this conversation until someone hands it back.`,
    },
    { skipIfUnconfigured: true },
  );
}
