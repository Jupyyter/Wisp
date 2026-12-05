import { Badge } from "@/components/ui/card";

export function ConversationStatus({ status }: { status: string }) {
  if (status === "handoff") return <Badge tone="warn">Needs a human</Badge>;
  if (status === "closed") return <Badge>Closed</Badge>;
  return <Badge tone="ok">Bot answering</Badge>;
}
