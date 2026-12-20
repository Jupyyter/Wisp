"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Pane } from "@/components/app/panes";
import { ChatbotFace } from "@/components/chatbot-picture";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";

/** The detail pane when what the address names isn't there any more. The list stays beside it. */
export function Gone({ what, section, back }: { what: string; section: "inbox" | "knowledge"; back: string }) {
  const { chatbot } = useParams<{ chatbot: string }>();
  return (
    <Pane className="flex-1 overflow-y-auto">
      <EmptyState
        className="flex-1"
        picture={<Puzzled />}
        title={`This ${what} is gone`}
        description="It may have been deleted."
        action={
          <Link href={`/app/${chatbot}/${section}`} className={buttonClass({ variant: "outline" })}>
            {back}
          </Link>
        }
      />
    </Pane>
  );
}

/** A chatbot with raised eyebrows: it can't find what it was asked for. */
export function Puzzled() {
  return (
    <span className="block size-28 overflow-hidden rounded-[28%] bg-brand text-brand-fg shadow-soft">
      <ChatbotFace face={163} className="size-full" />
    </span>
  );
}
