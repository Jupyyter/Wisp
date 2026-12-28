"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { Plus, Shuffle } from "lucide-react";
import { closePopup, openPopup } from "@/components/app/popup-address";
import { ChatbotFace } from "@/components/chatbot-picture";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Notice } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { createChatbotAction } from "@/lib/chatbot-actions";
import { nextFace } from "@/lib/faces";

/** How the new chatbot will look until somebody changes it. */
type NewLook = { accentColor: string; face: number };

type FormProps = {
  look: NewLook;
  /** Why the account can't have another one (plan limit), if that's the case. */
  limit: string | null;
  /** Opens the new chatbot, at this address. */
  onCreated: (href: string) => void;
  /** The way out, left of the main button. */
  cancel?: React.ReactNode;
};

/**
 * A chatbot being made: its face, which introduces itself while you type the
 * name. What it answers from comes next, in its knowledge base.
 */
function NewChatbotForm({ look, limit, onCreated, cancel }: FormProps) {
  const [name, setName] = useState("");
  const [face, setFace] = useState(look.face);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const called = name.trim();

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!called || pending) return;
    setError(null);
    start(async () => {
      const res = await createChatbotAction({ name: called, face });
      if (res.ok && res.data) onCreated(`/app/${res.data.slug}/knowledge`);
      else if (!res.ok) setError(res.error);
    });
  }

  return (
    <form onSubmit={create}>
      {/* The chatbot itself, on its own colour. */}
      <div className="room" style={{ "--paint": look.accentColor } as React.CSSProperties}>
        <div className="painted wallpaper group relative flex items-end gap-4 overflow-hidden rounded-3xl px-5 pt-6 sm:gap-6 sm:px-7">
          {/* A new face comes in with a blink. */}
          <ChatbotFace key={face} face={face} className="blink -mb-7 size-36 shrink-0 overflow-visible sm:size-44" />
          <div className="min-w-0 flex-1 self-stretch pb-5">
            <p className="relative w-fit max-w-full rounded-3xl rounded-bl-md bg-bg px-5 py-3.5 text-lg leading-snug text-fg shadow-soft [overflow-wrap:anywhere]">
              {called ? (
                <>
                  Hi, I&apos;m <strong className="font-[680]">{called}</strong>.
                </>
              ) : (
                "Hi! What's my name?"
              )}
            </p>
            <button
              type="button"
              onClick={() => setFace(nextFace([face]))}
              disabled={Boolean(limit)}
              className="mt-4 flex h-10 items-center gap-2 rounded-xl bg-black/20 px-3.5 text-[15px] font-[600] text-white transition-colors hover:bg-black/35 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring disabled:opacity-50"
            >
              <Shuffle className="size-4" strokeWidth={2.25} aria-hidden /> Another face
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <Field label="Name" hint="Your customers see it at the top of the chat. You can change it later.">
          <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="off" placeholder="Larch Help" disabled={Boolean(limit)} data-autofocus />
        </Field>
        {limit && (
          <Notice tone="warn">
            {limit}{" "}
            <Link href="/app/plans" className="font-[650] underline underline-offset-4">
              See the plans
            </Link>
          </Notice>
        )}
        {error && (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {cancel}
          <Button type="submit" loading={pending} disabled={Boolean(limit) || !called}>
            Create chatbot
          </Button>
        </div>
      </div>
    </form>
  );
}

/** For someone who has no chatbot yet: the form is the page. */
export function FirstChatbot(props: Omit<FormProps, "onCreated" | "cancel">) {
  const router = useRouter();
  return (
    <Card className="mx-auto max-w-2xl">
      <NewChatbotForm {...props} onCreated={(href) => router.push(href)} />
    </Card>
  );
}

const POPUP = "new";
const close = () => closePopup(POPUP);

/** "New chatbot", and the popup it opens. The popup is part of the address (?new=chatbot), so Back closes it. */
export function NewChatbot(props: Omit<FormProps, "onCreated" | "cancel">) {
  return (
    <>
      <Button onClick={() => openPopup(POPUP, "chatbot")} disabled={Boolean(props.limit)}>
        <Plus className="size-5" strokeWidth={2.25} /> New chatbot
      </Button>
      <Suspense fallback={null}>
        <NewChatbotPopup {...props} />
      </Suspense>
    </>
  );
}

function NewChatbotPopup(props: Omit<FormProps, "onCreated" | "cancel">) {
  const router = useRouter();
  const open = useSearchParams().has(POPUP);
  return (
    <Modal open={open} onClose={close} title="New chatbot" size="lg">
      <NewChatbotForm
        {...props}
        // In place of the popup's step in the history, so Back leads to the chatbots and not to an empty form.
        onCreated={(href) => router.replace(href)}
        cancel={
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        }
      />
    </Modal>
  );
}
