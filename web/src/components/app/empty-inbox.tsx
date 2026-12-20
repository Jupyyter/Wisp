import Link from "next/link";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";

/**
 * The inbox before the first conversation: where conversations come from, and
 * how to get one. `base` is the inbox's address; only people who may change
 * the chatbot (`canManage`) are sent to its other pages, and the first of those
 * is its knowledge base as long as that is empty (`nothingToRead`).
 */
export function EmptyInbox({ base, chatbot, canManage, nothingToRead, className }: { base: string; chatbot: Look; canManage: boolean; nothingToRead: boolean; className?: string }) {
  const home = base.replace(/\/inbox$/, "");
  return (
    <EmptyState
      className={className}
      picture={<ChatbotPicture {...chatbot} className="size-28 shadow-soft" />}
      title="No conversations yet"
      description="Questions from your website's chat, the API and the playground all arrive here. When the assistant can't help, you take over from this page."
      action={
        <>
          {canManage && (
            <Link href={nothingToRead ? `${home}/knowledge` : `${home}/widget`} className={buttonClass()}>
              {nothingToRead ? "Give it something to read" : "Put the chat on your site"}
            </Link>
          )}
          {!nothingToRead && (
            <Link href={`${home}/playground`} className={buttonClass({ variant: canManage ? "outline" : "primary" })}>
              Try it in the playground
            </Link>
          )}
        </>
      }
    />
  );
}
