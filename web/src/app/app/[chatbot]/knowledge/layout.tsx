import { Panes } from "@/components/app/panes";
import { SourceList } from "@/components/app/source-list";
import { listSources } from "@/lib/knowledge";
import { can } from "@/lib/permissions";
import { requireChatbot } from "@/lib/chatbots";

type Params = Promise<{ chatbot: string }>;

/** The knowledge base is one screen: the sources on the left, the open document on the right (the page). */
export default function KnowledgeLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  return (
    <Panes>
      <List params={params} />
      {children}
    </Panes>
  );
}

async function List({ params }: { params: Params }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  return (
    <SourceList
      chatbotId={chatbot.id}
      look={{ image: chatbot.image, face: chatbot.face, accentColor: chatbot.accentColor }}
      base={`/app/${chatbot.slug}/knowledge`}
      canManage={can(chatbot.role, "sources.manage")}
      sources={await listSources(chatbot.id)}
    />
  );
}
