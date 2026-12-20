import Link from "next/link";
import { Puzzled } from "@/components/app/gone";
import { Pane, Panes } from "@/components/app/panes";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";

/**
 * Shown when a chatbot, or a page of one, does not exist (it was deleted, the
 * address was mistyped), and for chatbots the person doesn't manage.
 */
export default function NotFound() {
  return (
    <Panes>
      <Pane className="flex-1 overflow-y-auto">
        <EmptyState
          as="h1"
          className="flex-1"
          picture={<Puzzled />}
          title="There is nothing here"
          description="It may have been deleted, or it belongs to a chatbot you don't manage."
          action={
            <Link href="/app" className={buttonClass()}>
              See your chatbots
            </Link>
          }
        />
      </Pane>
    </Panes>
  );
}
