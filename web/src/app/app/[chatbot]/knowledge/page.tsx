import type { Metadata } from "next";
import { SourceDetail } from "@/components/app/source-detail";
import { firstSourceId } from "@/lib/knowledge";
import { can } from "@/lib/permissions";
import { requireChatbot } from "@/lib/chatbots";

export const metadata: Metadata = { title: "Knowledge base" };

/**
 * The knowledge base with nothing chosen yet. On phones that is just the list
 * (see the layout); wide screens have room beside it, so the newest source is
 * already open there. An empty knowledge base is all list.
 */
export default async function KnowledgePage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  const id = await firstSourceId(chatbot.id);
  if (!id) return null;
  return <SourceDetail chatbotId={chatbot.id} base={`/app/${chatbot.slug}/knowledge`} id={id} canManage={can(chatbot.role, "sources.manage")} className="hidden lg:flex" />;
}
