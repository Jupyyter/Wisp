import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mail";

/** Emails everyone who manages the chatbot that a conversation is waiting for a person. */
export async function notifyHandoff(args: { chatbot: Pick<schema.Chatbot, "id" | "name" | "slug">; conversationId: string; question: string; reason?: string }) {
  const { chatbot } = args;
  const managers = await db
    .select({ email: schema.user.email })
    .from(schema.managers)
    .innerJoin(schema.user, eq(schema.user.id, schema.managers.userId))
    .where(eq(schema.managers.chatbotId, chatbot.id));
  if (managers.length === 0) return;

  await sendMail(
    {
      to: managers.map((m) => m.email),
      subject: `${chatbot.name}: a customer is waiting for a person`,
      body: [
        `${chatbot.name} handed a conversation over to the people who manage it.`,
        `Customer's last message: "${args.question.slice(0, 500)}"`,
        ...(args.reason ? [`Why: ${args.reason}`] : []),
      ],
      cta: { label: "Open the conversation", url: `${env.appUrl}/app/${chatbot.slug}/inbox/${args.conversationId}` },
      footer: `You get this email because you manage ${chatbot.name} on Wisp. It stays quiet in this conversation until someone hands it back.`,
    },
    { skipIfUnconfigured: true },
  );
}
