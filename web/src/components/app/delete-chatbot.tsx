"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Notice } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { deleteChatbot } from "@/lib/chatbot-actions";

/** The end of the Assistant page, for the owner: deleting the chatbot, after typing its name. */
export function DeleteChatbot({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (pending) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  function remove() {
    setError(null);
    start(async () => {
      // On success the action leads to the other chatbots.
      const res = await deleteChatbot(id, typed);
      if (res && !res.ok) setError(res.error);
    });
  }

  return (
    <Card
      title="Delete chatbot"
      description="Removes its knowledge base, conversations, API keys and invite links, for everyone who manages it. The chat on your website stops working. This can't be undone."
    >
      <Button variant="danger" onClick={() => setOpen(true)}>
        <Trash2 className="size-[18px]" strokeWidth={2} /> Delete chatbot
      </Button>

      <Modal
        open={open}
        onClose={close}
        dismissable={!pending}
        size="sm"
        title={`Delete ${name}?`}
        description="Everything it has is removed for everyone. This can't be undone."
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} loading={pending} disabled={typed.trim() !== name.trim()}>
              Delete forever
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={`Type “${name}” to confirm`}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} placeholder={name} data-autofocus />
          </Field>
          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      </Modal>
    </Card>
  );
}
