import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { WidgetForm } from "@/components/app/chatbot-forms";
import { NoAccess, SettingsHeader } from "@/components/app/settings";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { requireChatbot } from "@/lib/chatbots";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { embedSnippet } from "@/lib/snippet";

export const metadata: Metadata = { title: "Widget" };

/** The chat on the customer's website: its colour, where it may run, and the line that puts it there. */
export default async function WidgetPage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  if (!can(chatbot.role, "settings.manage")) {
    return (
      <>
        <SettingsHeader page="widget" />
        <NoAccess />
      </>
    );
  }

  const { id, name, image, face, accentColor, greeting, allowedOrigins, publicKey } = chatbot;
  return (
    <>
      <SettingsHeader
        page="widget"
        action={
          <Link href={`/demo?key=${publicKey}`} className={buttonClass({ variant: "outline" })}>
            Try it on the demo page <ArrowUpRight className="size-4" />
          </Link>
        }
      />
      <WidgetForm chatbot={{ id, name, image, face, accentColor, greeting, allowedOrigins }}>
        <Card
          title="Add it to your website"
          description={
            <>
              Paste this before the closing <code className="code-inline">&lt;/body&gt;</code> tag of every page that should show the chat button.
            </>
          }
        >
          <CodeBlock code={embedSnippet(env.appUrl, publicKey)} language="html" />
          <p className="mt-4 text-[15px] leading-relaxed text-fg-3">
            The key in it is public: it can only chat with this chatbot. Add <code className="code-inline">data-theme=&quot;auto&quot;</code> to follow the website&apos;s light or
            dark mode.
          </p>
        </Card>
      </WidgetForm>
    </>
  );
}
