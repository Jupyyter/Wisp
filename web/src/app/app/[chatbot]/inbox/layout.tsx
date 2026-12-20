import { InboxList } from "@/components/app/inbox-list";
import { Panes } from "@/components/app/panes";
import { listConversations } from "@/lib/inbox";
import { firstSourceId } from "@/lib/knowledge";
import { chatbotHome } from "@/lib/links";
import { can } from "@/lib/permissions";
import { requireChatbot } from "@/lib/chatbots";

type Params = Promise<{ chatbot: string }>;

/** The inbox is one screen: the conversations on the left, the open one on the right (the page). */
export default function InboxLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  return (
    <Panes>
      <List params={params} />
      {children}
    </Panes>
  );
}

async function List({ params }: { params: Params }) {
  const { chatbot } = await requireChatbot((await params).chatbot);
  const { rows, counts } = await listConversations(chatbot.id);
  const empty = rows.length === 0 && (await firstSourceId(chatbot.id)) === null;
  return (
    <InboxList
      base={chatbotHome(chatbot.slug)}
      chatbot={{ name: chatbot.name, image: chatbot.image, face: chatbot.face, accentColor: chatbot.accentColor }}
      rows={rows}
      counts={counts}
      canManage={can(chatbot.role, "settings.manage")}
      nothingToRead={empty}
    />
  );
}
