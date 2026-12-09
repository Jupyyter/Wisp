import { Badge } from "@/components/ui/card";

/** Who holds a conversation: a person (ember), the assistant (iris) or nobody. */
export function ConversationStatus({ status }: { status: string }) {
  if (status === "handoff")
    return (
      <Badge tone="human" dot>
        Needs a human
      </Badge>
    );
  if (status === "closed") return <Badge dot>Closed</Badge>;
  return (
    <Badge tone="brand" dot>
      Bot answering
    </Badge>
  );
}
