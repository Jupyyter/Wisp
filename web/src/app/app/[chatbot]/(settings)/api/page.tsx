import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { KeyRound, Terminal } from "lucide-react";
import { ApiKeys } from "@/components/app/api-keys";
import { NoAccess, SettingsHeader } from "@/components/app/settings";
import { Card } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { requireChatbot } from "@/lib/chatbots";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";

const linkClass = "font-[600] text-brand-text underline decoration-brand-line decoration-2 underline-offset-4 hover:decoration-brand-text";

export const metadata: Metadata = { title: "API" };

/** The keys for calling the chatbot from a server, and what such a call looks like. */
export default async function ApiPage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  if (!can(chatbot.role, "settings.manage")) {
    return (
      <>
        <SettingsHeader page="api" />
        <NoAccess />
      </>
    );
  }

  const keys = await db.query.apiKeys.findMany({
    where: eq(schema.apiKeys.chatbotId, chatbot.id),
    orderBy: [desc(schema.apiKeys.createdAt)],
  });
  const curl = `curl -N ${env.appUrl}/api/v1/chat \\
  -H "Authorization: Bearer wsp_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"message":"What is your refund policy?"}'`;

  return (
    <>
      <SettingsHeader page="api" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="API keys" icon={<KeyRound />} description="For calling the chatbot from your own server. Each key works for this chatbot only and is shown once, when you create it.">
          <ApiKeys
            chatbotId={chatbot.id}
            keys={keys.map((k) => ({
              id: k.id,
              name: k.name,
              prefix: k.prefix,
              createdAt: k.createdAt.toISOString(),
              lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
            }))}
          />
        </Card>
        <Card
          title="Asking a question"
          icon={<Terminal />}
          description={
            <>
              The answer streams back as events, citations first. Everything else is in the{" "}
              <Link href="/docs" className={linkClass}>
                API reference
              </Link>
              .
            </>
          }
        >
          <CodeBlock code={curl} language="bash" />
        </Card>
      </div>
    </>
  );
}
