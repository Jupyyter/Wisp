import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SourceDetail } from "@/components/app/source-detail";
import { can } from "@/lib/permissions";
import { requireChatbot } from "@/lib/chatbots";

export const metadata: Metadata = { title: "Knowledge base" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One source, open beside the list: where it came from and the exact passages the assistant can quote. */
export default async function SourcePage({ params }: { params: Promise<{ chatbot: string; id: string }> }) {
  const { chatbot: slug, id } = await params;
  const { chatbot } = await requireChatbot(slug);
  if (!UUID.test(id)) notFound();
  return <SourceDetail chatbotId={chatbot.id} base={`/app/${chatbot.slug}/knowledge`} id={id} canManage={can(chatbot.role, "sources.manage")} />;
}
