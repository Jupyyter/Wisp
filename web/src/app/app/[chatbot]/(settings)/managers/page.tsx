import type { Metadata } from "next";
import { Managers } from "@/components/app/managers";
import { requireChatbot } from "@/lib/chatbots";
import { env } from "@/lib/env";
import { checkManagerQuota, listActiveInvites, listManagers } from "@/lib/managers";
import { can } from "@/lib/permissions";

export const metadata: Metadata = { title: "Managers" };

/** Everyone who can open this chatbot, and the invite links that bring new people in. */
export default async function ManagersPage({ params }: { params: Promise<{ chatbot: string }> }) {
  const { chatbot, user } = await requireChatbot((await params).chatbot);
  const canManage = can(chatbot.role, "managers.manage");
  const [managers, invites, full] = await Promise.all([
    listManagers(chatbot.id),
    canManage ? listActiveInvites(chatbot.id) : Promise.resolve([]),
    canManage ? checkManagerQuota(chatbot.id, user.id) : Promise.resolve(null),
  ]);

  return (
    <Managers
      chatbot={{ id: chatbot.id, name: chatbot.name }}
      me={user.id}
      myRole={chatbot.role}
      canManage={canManage}
      full={full}
      managers={managers.map((m) => ({ ...m, joinedAt: m.joinedAt.toISOString() }))}
      invites={invites.map((i) => ({
        id: i.id,
        url: `${env.appUrl}/invite/${i.token}`,
        role: i.role,
        creatorName: i.creatorName,
        uses: i.uses,
        maxUses: i.maxUses,
        expiresAt: i.expiresAt.toISOString(),
      }))}
    />
  );
}
