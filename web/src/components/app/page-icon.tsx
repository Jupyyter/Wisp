import { AppWindow, BookOpenText, CodeXml, Inbox, MessagesSquare, Smile, UsersRound } from "lucide-react";
import type { ChatbotPage } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const ICONS = { inbox: Inbox, knowledge: BookOpenText, playground: MessagesSquare, assistant: Smile, widget: AppWindow, api: CodeXml, managers: UsersRound } satisfies Record<ChatbotPage, unknown>;

/** The sign of one of a chatbot's pages: the same in the menu and beside the page's title. */
export function PageIcon({ page, className }: { page: ChatbotPage; className?: string }) {
  const Icon = ICONS[page];
  return <Icon aria-hidden className={cn("size-5 shrink-0", className)} strokeWidth={2} />;
}
