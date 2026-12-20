import type { Metadata } from "next";
import { ConversationDetail } from "@/components/app/conversation-detail";
import { firstConversationId, toInboxStatus } from "@/lib/inbox";
import { chatbotHome } from "@/lib/links";
import { requireChatbot } from "@/lib/chatbots";

export const metadata: Metadata = { title: "Inbox" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The inbox with nothing chosen yet, which is also where a chatbot opens. On
 * phones that is just the list (see the layout); wide screens have room beside
 * it, so the conversation at the top of the list is already open there.
 */
export default async function InboxPage({ params, searchParams }: { params: Promise<{ chatbot: string }>; searchParams: SearchParams }) {
  const [{ chatbot: slug }, sp] = await Promise.all([params, searchParams]);
  const { chatbot } = await requireChatbot(slug);
  const id = await firstConversationId(chatbot.id, toInboxStatus(sp.status));
  if (!id) return null; // nothing to open: the list says so
  return <ConversationDetail chatbot={chatbot} base={chatbotHome(chatbot.slug)} id={id} className="hidden lg:flex" />;
}
