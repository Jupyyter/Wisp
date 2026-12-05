import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";

/** Emails every workspace member that a conversation is waiting for a human. */
export async function notifyHandoff(args: { workspaceId: string; conversationId: string; question: string; reason?: string }) {
  const members = await db
    .select({ email: schema.user.email })
    .from(schema.memberships)
    .innerJoin(schema.user, eq(schema.user.id, schema.memberships.userId))
    .where(eq(schema.memberships.workspaceId, args.workspaceId));
  if (members.length === 0) return;

  await sendMail(
    {
      to: members.map((m) => m.email),
      subject: "A customer is waiting for a human",
      body: [
        "Your assistant handed a conversation over to the team.",
        `Customer's last message: "${args.question.slice(0, 500)}"`,
        ...(args.reason ? [`Why: ${args.reason}`] : []),
      ],
      cta: { label: "Open the conversation", url: `${env.appUrl}/app/conversations/${args.conversationId}` },
      footer: "You get this email because you are a member of this Wisp workspace. The bot stays silent in this conversation until you hand it back.",
    },
    { skipIfUnconfigured: true },
  );
}
