"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, Pipette } from "lucide-react";
import { AnotherFace } from "@/components/app/another-face";
import { ChatPreview } from "@/components/app/chat-preview";
import { EditablePicture } from "@/components/app/editable-picture";
import { ChatbotPicture, type Look } from "@/components/chatbot-picture";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Hint, Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { ACCENTS } from "@/lib/accents";
import { updateAssistant, updateWidget, type ActionResult } from "@/lib/actions";
import { changeChatbotFace, removeChatbotPicture, uploadChatbotPicture } from "@/lib/chatbot-actions";
import { nextFace } from "@/lib/faces";
import { cn, readableOn } from "@/lib/utils";

function useSavedToast(state: ActionResult | null, what: string) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(`${what} saved`);
    else toast.error("Could not save", state.error);
  }, [state, what]);
}

/** Cards with the form, and beside them the chat it changes, which stays in view while they scroll. */
function WithPreview({ children, preview }: { children: React.ReactNode; preview: React.ReactNode }) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <div className="min-w-0 space-y-5">{children}</div>
      <div className="min-w-0 xl:sticky xl:top-0">{preview}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

type AssistantFields = Look & { id: string; name: string; greeting: string; systemPrompt: string; handoffEnabled: boolean };

/** `children` follows the form: deleting the chatbot. */
export function AssistantForm({ chatbot, children }: { chatbot: AssistantFields; children?: React.ReactNode }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateAssistant, null);
  const [name, setName] = useState(chatbot.name);
  const [greeting, setGreeting] = useState(chatbot.greeting);
  const { look, picture } = usePicture(chatbot);
  useSavedToast(state, "Assistant");

  return (
    <WithPreview preview={<ChatPreview {...look} name={name || "Assistant"} greeting={greeting || "…"} visitor="Can I get a refund?" />}>
      <Card>
        <form action={action} className="space-y-6">
          <input type="hidden" name="chatbotId" value={chatbot.id} />
          <div className="flex flex-col gap-x-6 gap-y-5 sm:flex-row sm:items-start">
            {picture}
            <div className="min-w-0 flex-1 space-y-6">
              <Field label="Name" hint="What customers see at the top of the chat, next to the picture. Click the picture to change it.">
                <Input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
              </Field>
            </div>
          </div>
          <Field label="Greeting" hint="The first message visitors see, before they ask anything.">
            <Input name="greeting" value={greeting} onChange={(e) => setGreeting(e.target.value)} required maxLength={300} />
          </Field>
          <Field label="Instructions" hint="Tone and rules. The passages it answers from, and how to cite them, are added for you.">
            <Textarea name="systemPrompt" defaultValue={chatbot.systemPrompt} rows={6} required minLength={10} maxLength={4000} />
          </Field>
          <label className="flex cursor-pointer items-start gap-4 rounded-2xl bg-human-soft px-5 py-4">
            <input type="checkbox" name="handoffEnabled" defaultChecked={chatbot.handoffEnabled} className="mt-0.5 size-5 shrink-0 accent-human" />
            <span>
              <span className="text-base font-[620] text-fg">Hand over to a person when needed</span>
              <span className="mt-0.5 block text-[15px] leading-relaxed text-fg-2">
                When it can&apos;t help, or the visitor asks for someone, the conversation goes to the inbox, its managers get an email, and the assistant stays quiet until
                someone hands it back.
              </span>
            </span>
          </label>
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </form>
      </Card>
      {children}
    </WithPreview>
  );
}

/**
 * The chatbot's picture in the form. Uploading or removing one, or drawing it
 * with another face, is saved at once, so the menu and the preview follow.
 */
function usePicture(chatbot: AssistantFields) {
  const router = useRouter();
  const [image, setImage] = useState(chatbot.image);
  const [face, setFace] = useState(chatbot.face);
  const look: Look = { image, face, accentColor: chatbot.accentColor };

  // Trying a few faces in a row saves only the one they stop at.
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  function another() {
    const next = nextFace([face]);
    setFace(next);
    clearTimeout(saving.current);
    saving.current = setTimeout(async () => {
      const res = await changeChatbotFace(chatbot.id, next);
      if (!res.ok) toast.error("Could not change the face", res.error);
    }, 500);
  }

  const picture = (
    <div className="shrink-0">
      <EditablePicture
        noun="picture"
        shape="rounded"
        hasImage={Boolean(image)}
        upload={(fd) => uploadChatbotPicture(chatbot.id, fd)}
        remove={() => removeChatbotPicture(chatbot.id)}
        onChanged={(next) => {
          setImage(next);
          router.refresh();
        }}
      >
        <ChatbotPicture key={face} {...look} className="blink size-28" />
      </EditablePicture>
      {!image && <AnotherFace onClick={another} className="w-32" />}
    </div>
  );
  return { look, picture };
}

/* ------------------------------------------------------------------ */
/* Widget                                                              */
/* ------------------------------------------------------------------ */

type WidgetFields = Look & { id: string; name: string; greeting: string; allowedOrigins: string };

/** `children` follows the form: the snippet that puts the chat on a website. */
export function WidgetForm({ chatbot, children }: { chatbot: WidgetFields; children: React.ReactNode }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateWidget, null);
  const [color, setColor] = useState(chatbot.accentColor);
  useSavedToast(state, "Widget");

  // These pages are painted in the chatbot's colour too, so they show the one being tried. Leaving the page puts the saved one back.
  useEffect(() => {
    if (color === chatbot.accentColor) return;
    const root = document.documentElement;
    root.style.setProperty("--paint", color);
    return () => {
      root.style.removeProperty("--paint");
    };
  }, [color, chatbot.accentColor]);

  const { name, image, face, greeting } = chatbot;
  const suggested = ACCENTS.includes(color.toLowerCase());
  return (
    <WithPreview preview={<ChatPreview image={image} face={face} accentColor={color} name={name} greeting={greeting} visitor="Do you ship to Romania?" />}>
      <Card>
        <form action={action} className="space-y-7">
          <input type="hidden" name="chatbotId" value={chatbot.id} />
          <div role="group" aria-labelledby="colour-label" className="@container">
            <p id="colour-label" className="text-[15px] font-[600] text-fg">
              Colour
            </p>
            {/* Nine in all: one row where there is room, otherwise five and four. */}
            <div className="mt-3 grid max-w-[23.5rem] grid-cols-5 justify-items-start gap-y-3 @2xl:w-fit @2xl:max-w-none @2xl:grid-cols-9 @2xl:gap-x-3">
              {ACCENTS.map((c) => (
                <Swatch key={c} on={color.toLowerCase() === c}>
                  <button
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`Use ${c}`}
                    aria-pressed={color.toLowerCase() === c}
                    className="group block rounded-[28%] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
                  >
                    <ChatbotPicture image={null} face={face} accentColor={c} on="website" className="size-12 sm:size-14" />
                  </button>
                </Swatch>
              ))}
              {/* Any other colour: the browser's own picker, under a tile of every hue or of the one chosen. */}
              <Swatch on={!suggested}>
                <label
                  className="relative flex size-12 cursor-pointer items-center justify-center rounded-[28%] text-white sm:size-14 focus-within:ring-4 focus-within:ring-brand-ring"
                  style={suggested ? { background: "conic-gradient(from 90deg, #e5484d, #f5a623, #46a758, #0aa5c0, #3e63dd, #a144af, #e5484d)" } : { background: color, color: readableOn(color) }}
                  title="Another colour"
                >
                  <Pipette className="size-5" strokeWidth={2.25} aria-hidden />
                  <input type="color" name="accentColor" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Accent colour" className="absolute inset-0 size-full cursor-pointer opacity-0" />
                </label>
              </Swatch>
            </div>
            <Hint className="mt-3.5">Of the chat on your website, the chatbot&apos;s face and these pages.</Hint>
          </div>
          <Field label="Allowed websites" hint="The chat only works on these. Separate them with commas; leave empty to allow any site.">
            <Input name="allowedOrigins" defaultValue={chatbot.allowedOrigins} placeholder="https://example.com, https://help.example.com" />
          </Field>
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </form>
      </Card>
      {children}
    </WithPreview>
  );
}

/** A colour to pick. The chosen one has a ring around it and a tick on its corner. */
function Swatch({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className={cn("relative rounded-[30%] p-1 transition-shadow", on ? "shadow-[0_0_0_3px_var(--fg)]" : "hover:shadow-[0_0_0_2px_var(--line-strong)]")}>
      {children}
      {on && (
        <span aria-hidden className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-fg text-bg ring-2 ring-bg">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </span>
  );
}
