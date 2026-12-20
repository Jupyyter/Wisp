import type { Metadata } from "next";
import { AssistantForm } from "@/components/app/chatbot-forms";
import { DeleteChatbot } from "@/components/app/delete-chatbot";
import { NoAccess, SettingsHeader } from "@/components/app/settings";
import { requireChatbot } from "@/lib/chatbots";
import { can } from "@/lib/permissions";

export const metadata: Metadata = { title: "Assistant" };

/** Who the chatbot is: its picture and name, how it greets and answers. At the end, deleting it. */
export default async function AssistantPage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  const { id, name, image, face, accentColor, greeting, systemPrompt, handoffEnabled } = chatbot;
  return (
    <>
      <SettingsHeader page="assistant" />
      {can(chatbot.role, "settings.manage") ? (
        <AssistantForm chatbot={{ id, name, image, face, accentColor, greeting, systemPrompt, handoffEnabled }}>
          {can(chatbot.role, "chatbot.delete") && <DeleteChatbot id={id} name={name} />}
        </AssistantForm>
      ) : (
        <NoAccess />
      )}
    </>
  );
}
