import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConversationDetail } from "@/components/app/conversation-detail";
import { chatbotHome } from "@/lib/links";
import { requireChatbot } from "@/lib/chatbots";

export const metadata: Metadata = { title: "Inbox" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({ params }: { params: Promise<{ chatbot: string; id: string }> }) {
  const { chatbot: slug, id } = await params;
  const { chatbot } = await requireChatbot(slug);
  if (!UUID.test(id)) notFound();
  return <ConversationDetail chatbot={chatbot} base={chatbotHome(chatbot.slug)} id={id} />;
}
